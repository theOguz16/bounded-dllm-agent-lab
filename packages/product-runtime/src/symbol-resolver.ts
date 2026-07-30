import { lstat, readdir, readFile, realpath } from "node:fs/promises";
import path from "node:path";
import ts from "typescript";

import { hashCanonicalJson } from "./agent-event-ledger.js";
import { canonicalizeRepositoryRelativePath } from "./runtime-contract-foundation.js";

export const RESOLVED_SYMBOL_SCHEMA_VERSION = "bounded.resolved-symbol/v1" as const;
export const SYMBOL_RESOLVER_VERSION = "bounded.symbol-resolver/v1" as const;

export type SupportedSymbolLanguage = "typescript" | "javascript";

export type SymbolKind =
  | "function"
  | "class"
  | "interface"
  | "type"
  | "variable"
  | "method"
  | "property"
  | "enum"
  | "module"
  | "unknown";

export interface RepositorySnapshot {
  repositoryId: string;
  commitSha: string;
  rootPath: string;
}

export interface ResolvedSymbol {
  schemaVersion: typeof RESOLVED_SYMBOL_SCHEMA_VERSION;
  symbolId: string;
  name: string;
  kind: SymbolKind;
  language: SupportedSymbolLanguage;
  repositoryId: string;
  commitSha: string;
  filePath: string;
  startLine: number;
  endLine: number;
  exported: boolean;
  defaultExport: boolean;
  declarationTextHash: string;
}

export type SymbolResolutionStatus =
  | "resolved"
  | "ambiguous"
  | "not_found"
  | "outside_scope"
  | "unsupported_file"
  | "parse_failed";

export interface SymbolQuery {
  name: string;
  candidatePaths?: string[];
  readablePaths: string[];
  forbiddenPaths: string[];
  preferredKinds?: SymbolKind[];
  importerPath?: string;
}

export interface SymbolResolutionDiagnostic {
  code: string;
  severity: "info" | "warning" | "error";
  message: string;
  filePath?: string;
}

export interface SymbolResolutionResult {
  status: SymbolResolutionStatus;
  query: SymbolQuery;
  matches: ResolvedSymbol[];
  diagnostics: SymbolResolutionDiagnostic[];
}

export interface SymbolResolverBudget {
  maxFilesScanned: number;
  maxBytesRead: number;
  maxSymbolsReturned: number;
}

export interface SymbolResolverScope {
  readablePaths: string[];
  forbiddenPaths: string[];
  budget?: SymbolResolverBudget;
}

export interface SymbolResolver {
  resolveSymbol(
    repository: RepositorySnapshot,
    query: SymbolQuery
  ): Promise<SymbolResolutionResult>;
  resolveDirectDependencies(
    repository: RepositorySnapshot,
    symbol: ResolvedSymbol,
    scope: SymbolResolverScope
  ): Promise<ResolvedSymbol[]>;
  findReferencingTests(
    repository: RepositorySnapshot,
    symbol: ResolvedSymbol,
    scope: SymbolResolverScope
  ): Promise<string[]>;
}

type InternalDeclaration = {
  name: string;
  kind: SymbolKind;
  filePath: string;
  language: SupportedSymbolLanguage;
  startLine: number;
  endLine: number;
  start: number;
  end: number;
  exported: boolean;
  defaultExport: boolean;
  declarationTextHash: string;
  identifiers: Set<string>;
};

type ImportBinding = {
  localName: string;
  importedName: string;
  specifier: string;
  targetPath?: string;
  external: boolean;
};

type ExportBinding = {
  exportedName: string;
  localName: string;
  specifier?: string;
  targetPath?: string;
  exportAll: boolean;
};

type ParsedSource = {
  filePath: string;
  content: string;
  sourceFile: ts.SourceFile;
  declarations: InternalDeclaration[];
  imports: ImportBinding[];
  exports: ExportBinding[];
  parseFailed: boolean;
};

type RepositoryIndex = {
  repository: RepositorySnapshot;
  files: Map<string, ParsedSource>;
  unsupportedCandidates: string[];
  symlinkCandidates: string[];
  diagnostics: SymbolResolutionDiagnostic[];
};

const SOURCE_EXTENSIONS = [".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"] as const;
const TYPESCRIPT_EXTENSIONS = new Set([".ts", ".tsx", ".mts", ".cts"]);
const IGNORED_DIRECTORIES = new Set([".git", "node_modules", "dist", "build", "coverage", "reports"]);
const DEFAULT_BUDGET: SymbolResolverBudget = Object.freeze({
  maxFilesScanned: 5_000,
  maxBytesRead: 64 * 1024 * 1024,
  maxSymbolsReturned: 1_000
});

class ResolverBudgetError extends Error {
  constructor(readonly code: string) {
    super("Symbol resolver budget exceeded.");
    this.name = "ResolverBudgetError";
  }
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function cloneFreeze<T>(value: T): T {
  return deepFreeze(structuredClone(value));
}

function diagnostic(
  code: string,
  severity: SymbolResolutionDiagnostic["severity"],
  message: string,
  filePath?: string
): SymbolResolutionDiagnostic {
  return deepFreeze({ code, severity, message, ...(filePath === undefined ? {} : { filePath }) });
}

function result(
  status: SymbolResolutionStatus,
  query: SymbolQuery,
  matches: ResolvedSymbol[],
  diagnostics: SymbolResolutionDiagnostic[]
): SymbolResolutionResult {
  return cloneFreeze({ status, query, matches, diagnostics });
}

function languageFor(filePath: string): SupportedSymbolLanguage | null {
  const extension = path.posix.extname(filePath).toLowerCase();
  if (!(SOURCE_EXTENSIONS as readonly string[]).includes(extension)) return null;
  return TYPESCRIPT_EXTENSIONS.has(extension) ? "typescript" : "javascript";
}

function scriptKindFor(filePath: string): ts.ScriptKind {
  const extension = path.posix.extname(filePath).toLowerCase();
  if (extension === ".tsx") return ts.ScriptKind.TSX;
  if (extension === ".jsx") return ts.ScriptKind.JSX;
  return TYPESCRIPT_EXTENSIONS.has(extension) ? ts.ScriptKind.TS : ts.ScriptKind.JS;
}

function validateBudget(value: SymbolResolverBudget | undefined): SymbolResolverBudget {
  const budget = value ?? DEFAULT_BUDGET;
  for (const [field, count] of Object.entries(budget)) {
    if (!Number.isSafeInteger(count) || count < 1) {
      throw new TypeError(`${field} must be a positive safe integer.`);
    }
  }
  return cloneFreeze(budget);
}

function normalizePaths(paths: readonly string[]): string[] {
  return [...new Set(paths.map(canonicalizeRepositoryRelativePath))].sort();
}

function containsPath(scopes: readonly string[], filePath: string): boolean {
  return scopes.some((scope) => filePath === scope || filePath.startsWith(`${scope}/`));
}

function isForbidden(filePath: string, forbiddenPaths: readonly string[]): boolean {
  return containsPath(forbiddenPaths, filePath);
}

function isReadable(filePath: string, readablePaths: readonly string[], forbiddenPaths: readonly string[]): boolean {
  return !isForbidden(filePath, forbiddenPaths) && containsPath(readablePaths, filePath);
}

function nodeName(node: ts.Node & { name?: ts.DeclarationName }): string | null {
  const name = node.name;
  if (name === undefined) return null;
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text;
  return null;
}

function hasModifier(node: ts.Node, kind: ts.SyntaxKind): boolean {
  return ts.canHaveModifiers(node) && (ts.getModifiers(node)?.some((modifier) => modifier.kind === kind) ?? false);
}

function collectIdentifiers(node: ts.Node): Set<string> {
  const identifiers = new Set<string>();
  const visit = (child: ts.Node) => {
    if (ts.isIdentifier(child)) identifiers.add(child.text);
    ts.forEachChild(child, visit);
  };
  ts.forEachChild(node, visit);
  return identifiers;
}

function declarationKind(node: ts.Node): SymbolKind | null {
  if (ts.isFunctionDeclaration(node)) return "function";
  if (ts.isClassDeclaration(node)) return "class";
  if (ts.isInterfaceDeclaration(node)) return "interface";
  if (ts.isTypeAliasDeclaration(node)) return "type";
  if (ts.isEnumDeclaration(node)) return "enum";
  if (ts.isModuleDeclaration(node)) return "module";
  if (ts.isMethodDeclaration(node) || ts.isMethodSignature(node)) return "method";
  if (ts.isPropertyDeclaration(node) || ts.isPropertySignature(node) || ts.isPropertyAssignment(node)) return "property";
  if (ts.isVariableDeclaration(node)) return "variable";
  return null;
}

function makeDeclaration(
  repository: RepositorySnapshot,
  filePath: string,
  language: SupportedSymbolLanguage,
  sourceFile: ts.SourceFile,
  node: ts.Node,
  name: string,
  kind: SymbolKind,
  exported: boolean,
  defaultExport: boolean
): InternalDeclaration {
  const start = node.getStart(sourceFile);
  const end = node.getEnd();
  const startLine = sourceFile.getLineAndCharacterOfPosition(start).line + 1;
  const endLine = sourceFile.getLineAndCharacterOfPosition(Math.max(start, end - 1)).line + 1;
  const declarationTextHash = hashCanonicalJson(sourceFile.text.slice(start, end));
  return {
    name,
    kind,
    filePath,
    language,
    startLine,
    endLine,
    start,
    end,
    exported,
    defaultExport,
    declarationTextHash,
    identifiers: collectIdentifiers(node)
  };
}

function extractDeclarations(
  repository: RepositorySnapshot,
  filePath: string,
  language: SupportedSymbolLanguage,
  sourceFile: ts.SourceFile
): InternalDeclaration[] {
  const declarations: InternalDeclaration[] = [];
  const visitMember = (member: ts.ClassElement | ts.TypeElement, parentExported: boolean) => {
    const kind = declarationKind(member);
    const name = nodeName(member);
    if (kind !== null && name !== null) {
      declarations.push(makeDeclaration(
        repository,
        filePath,
        language,
        sourceFile,
        member,
        name,
        kind,
        parentExported,
        false
      ));
    }
  };
  for (const statement of sourceFile.statements) {
    const exported = hasModifier(statement, ts.SyntaxKind.ExportKeyword);
    const defaultExport = hasModifier(statement, ts.SyntaxKind.DefaultKeyword);
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) {
          declarations.push(makeDeclaration(
            repository,
            filePath,
            language,
            sourceFile,
            declaration,
            declaration.name.text,
            "variable",
            exported,
            false
          ));
          if (declaration.initializer !== undefined && ts.isObjectLiteralExpression(declaration.initializer)) {
            for (const property of declaration.initializer.properties) {
              const propertyName = nodeName(property);
              if (
                propertyName !== null &&
                (ts.isPropertyAssignment(property) || ts.isMethodDeclaration(property))
              ) {
                declarations.push(makeDeclaration(
                  repository,
                  filePath,
                  language,
                  sourceFile,
                  property,
                  propertyName,
                  ts.isMethodDeclaration(property) ? "method" : "property",
                  exported,
                  false
                ));
              }
            }
          }
        }
      }
      continue;
    }
    const kind = declarationKind(statement);
    const name = nodeName(statement);
    if (kind !== null && (name !== null || defaultExport)) {
      declarations.push(makeDeclaration(
        repository,
        filePath,
        language,
        sourceFile,
        statement,
        name ?? "default",
        kind,
        exported || defaultExport,
        defaultExport
      ));
      if (ts.isClassDeclaration(statement) || ts.isInterfaceDeclaration(statement)) {
        for (const member of statement.members) visitMember(member, exported || defaultExport);
      }
    }
  }
  for (const statement of sourceFile.statements) {
    if (
      ts.isExportAssignment(statement) &&
      !statement.isExportEquals &&
      ts.isIdentifier(statement.expression)
    ) {
      const exportedName = statement.expression.text;
      const target = declarations.find((entry) => entry.name === exportedName);
      if (target !== undefined) {
        target.exported = true;
        target.defaultExport = true;
      }
    }
  }
  return declarations;
}

function extractModuleBindings(sourceFile: ts.SourceFile): {
  imports: ImportBinding[];
  exports: ExportBinding[];
} {
  const imports: ImportBinding[] = [];
  const exports: ExportBinding[] = [];
  for (const statement of sourceFile.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
      const specifier = statement.moduleSpecifier.text;
      const external = !specifier.startsWith(".");
      const clause = statement.importClause;
      if (clause?.name !== undefined) {
        imports.push({ localName: clause.name.text, importedName: "default", specifier, external });
      }
      if (clause?.namedBindings !== undefined) {
        if (ts.isNamespaceImport(clause.namedBindings)) {
          imports.push({ localName: clause.namedBindings.name.text, importedName: "*", specifier, external });
        } else {
          for (const element of clause.namedBindings.elements) {
            imports.push({
              localName: element.name.text,
              importedName: element.propertyName?.text ?? element.name.text,
              specifier,
              external
            });
          }
        }
      }
    }
    if (ts.isExportDeclaration(statement) && statement.moduleSpecifier !== undefined && ts.isStringLiteral(statement.moduleSpecifier)) {
      const specifier = statement.moduleSpecifier.text;
      if (statement.exportClause === undefined) {
        exports.push({ exportedName: "*", localName: "*", specifier, exportAll: true });
      } else if (ts.isNamedExports(statement.exportClause)) {
        for (const element of statement.exportClause.elements) {
          exports.push({
            exportedName: element.name.text,
            localName: element.propertyName?.text ?? element.name.text,
            specifier,
            exportAll: false
          });
        }
      }
    } else if (ts.isExportDeclaration(statement) && statement.exportClause !== undefined && ts.isNamedExports(statement.exportClause)) {
      for (const element of statement.exportClause.elements) {
        exports.push({
          exportedName: element.name.text,
          localName: element.propertyName?.text ?? element.name.text,
          exportAll: false
        });
      }
    }
  }
  return { imports, exports };
}

function resolveModulePath(fromPath: string, specifier: string, files: ReadonlySet<string>): string | undefined {
  if (!specifier.startsWith(".")) return undefined;
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(fromPath), specifier));
  if (base === ".." || base.startsWith("../") || path.posix.isAbsolute(base)) return undefined;
  const explicitExtension = path.posix.extname(base).toLowerCase();
  const extensionlessBase = (SOURCE_EXTENSIONS as readonly string[]).includes(explicitExtension)
    ? base.slice(0, -explicitExtension.length)
    : base;
  const candidates = [
    base,
    ...SOURCE_EXTENSIONS.map((extension) => `${base}${extension}`),
    ...SOURCE_EXTENSIONS.map((extension) => `${extensionlessBase}${extension}`),
    ...SOURCE_EXTENSIONS.map((extension) => path.posix.join(base, `index${extension}`))
  ];
  return candidates.find((candidate) => files.has(candidate));
}

function usesNamespaceMember(sourceFile: ts.SourceFile, namespaceName: string, memberName: string): boolean {
  let found = false;
  const visit = (node: ts.Node) => {
    if (
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === namespaceName &&
      node.name.text === memberName
    ) {
      found = true;
      return;
    }
    if (!found) ts.forEachChild(node, visit);
  };
  ts.forEachChild(sourceFile, visit);
  return found;
}

function toResolved(repository: RepositorySnapshot, declaration: InternalDeclaration): ResolvedSymbol {
  const identity = {
    repositoryId: repository.repositoryId,
    commitSha: repository.commitSha,
    filePath: declaration.filePath,
    name: declaration.name,
    kind: declaration.kind,
    start: declaration.start
  };
  return deepFreeze({
    schemaVersion: RESOLVED_SYMBOL_SCHEMA_VERSION,
    symbolId: hashCanonicalJson(identity),
    name: declaration.name,
    kind: declaration.kind,
    language: declaration.language,
    repositoryId: repository.repositoryId,
    commitSha: repository.commitSha,
    filePath: declaration.filePath,
    startLine: declaration.startLine,
    endLine: declaration.endLine,
    exported: declaration.exported,
    defaultExport: declaration.defaultExport,
    declarationTextHash: declaration.declarationTextHash
  });
}

function isTestPath(filePath: string): boolean {
  const segments = filePath.split("/");
  return (
    segments.includes("test") ||
    segments.includes("tests") ||
    segments.includes("__tests__") ||
    /\.(?:test|spec)\.(?:ts|tsx|js|jsx|mjs|cjs)$/.test(filePath)
  );
}

export class TypeScriptJavaScriptSymbolResolver implements SymbolResolver {
  private readonly budget: SymbolResolverBudget;

  constructor(budget?: SymbolResolverBudget) {
    this.budget = validateBudget(budget);
  }

  async resolveSymbol(repository: RepositorySnapshot, query: SymbolQuery): Promise<SymbolResolutionResult> {
    let normalizedQuery: SymbolQuery;
    try {
      normalizedQuery = this.normalizeQuery(query);
    } catch {
      return result("outside_scope", cloneFreeze(query), [], [
        diagnostic("SYMBOL_OUTSIDE_SCOPE", "error", "Symbol query contains a non-canonical or unauthorized path.")
      ]);
    }
    let index: RepositoryIndex;
    try {
      index = await this.buildIndex(repository, {
        readablePaths: normalizedQuery.readablePaths,
        forbiddenPaths: normalizedQuery.forbiddenPaths
      }, normalizedQuery.candidatePaths);
    } catch (error) {
      if (error instanceof ResolverBudgetError) {
        return result("not_found", normalizedQuery, [], [
          diagnostic(error.code, "error", "Symbol resolver budget was exceeded."),
          diagnostic("SYMBOL_RESOLVER_BUDGET_EXCEEDED", "error", "Symbol resolver did not return a partial result.")
        ]);
      }
      throw error;
    }
    const relevantParseFailure = [...index.files.values()].some((file) =>
      file.parseFailed &&
      (normalizedQuery.candidatePaths === undefined
        ? file.declarations.some((entry) => entry.name === normalizedQuery.name)
        : normalizedQuery.candidatePaths.includes(file.filePath))
    );
    if (relevantParseFailure) {
      return result("parse_failed", normalizedQuery, [], [
        diagnostic("SYMBOL_PARSE_FAILED", "error", "A candidate source file could not be parsed safely.")
      ]);
    }

    const allDeclarations = [...index.files.values()].flatMap((file) => file.declarations);
    const preferred = normalizedQuery.preferredKinds;
    const candidateSet = normalizedQuery.candidatePaths === undefined
      ? null
      : new Set(normalizedQuery.candidatePaths);
    let targetName = normalizedQuery.name;
    let targetPaths: Set<string> | null = candidateSet;
    let importedMatches: InternalDeclaration[] | null = null;
    if (normalizedQuery.importerPath !== undefined) {
      const importer = index.files.get(normalizedQuery.importerPath);
      const binding = importer?.imports.find((entry) => {
        if (entry.importedName === "*" && normalizedQuery.name.startsWith(`${entry.localName}.`)) return true;
        return entry.localName === normalizedQuery.name;
      });
      if (binding !== undefined && !binding.external && binding.targetPath !== undefined) {
        targetName = binding.importedName === "*"
          ? normalizedQuery.name.slice(binding.localName.length + 1)
          : binding.importedName;
        targetPaths = new Set([binding.targetPath]);
        importedMatches = this.resolveExport(index, binding.targetPath, targetName, new Set());
      }
    }

    let named = importedMatches ?? allDeclarations.filter((entry) => entry.name === targetName);
    if (targetPaths !== null) {
      const expandedPaths = new Set<string>();
      for (const candidate of targetPaths) {
        expandedPaths.add(candidate);
        const exported = this.resolveExport(index, candidate, targetName, new Set());
        for (const entry of exported) {
          expandedPaths.add(entry.filePath);
          if (!named.includes(entry)) named.push(entry);
        }
      }
      named = named.filter((entry) => expandedPaths.has(entry.filePath));
    }
    if (preferred !== undefined && preferred.length > 0) {
      named = named.filter((entry) => preferred.includes(entry.kind));
    }
    const accessible = named.filter((entry) =>
      isReadable(entry.filePath, normalizedQuery.readablePaths, normalizedQuery.forbiddenPaths)
    );
    const deduplicated = [...new Map(
      accessible
        .sort((left, right) => left.filePath.localeCompare(right.filePath) || left.start - right.start)
        .map((entry) => [`${entry.filePath}:${entry.start}:${entry.kind}`, entry])
    ).values()];

    if (deduplicated.length > this.budget.maxSymbolsReturned) {
      return result("not_found", normalizedQuery, [], [
        diagnostic("SYMBOL_RESOLVER_RESULT_BUDGET_EXCEEDED", "error", "Symbol resolver result budget was exceeded."),
        diagnostic("SYMBOL_RESOLVER_BUDGET_EXCEEDED", "error", "Symbol resolver did not return a partial result.")
      ]);
    }
    if (deduplicated.length === 1) {
      const externalDiagnostics = this.externalDependencyDiagnostics(index, deduplicated[0]);
      return result("resolved", normalizedQuery, [toResolved(repository, deduplicated[0])], [
        ...index.diagnostics,
        ...externalDiagnostics
      ]);
    }
    if (deduplicated.length > 1) {
      return result("ambiguous", normalizedQuery, deduplicated.map((entry) => toResolved(repository, entry)), [
        ...index.diagnostics,
        diagnostic("SYMBOL_AMBIGUOUS", "warning", "Multiple symbols match the query.")
      ]);
    }
    if (named.length > 0 || index.symlinkCandidates.length > 0) {
      return result("outside_scope", normalizedQuery, [], [
        diagnostic("SYMBOL_OUTSIDE_SCOPE", "error", "The symbol exists only outside the authorized read scope.")
      ]);
    }
    if (
      index.unsupportedCandidates.length > 0 &&
      normalizedQuery.candidatePaths !== undefined &&
      normalizedQuery.candidatePaths.every((candidate) => languageFor(candidate) === null)
    ) {
      return result("unsupported_file", normalizedQuery, [], [
        diagnostic("SYMBOL_UNSUPPORTED_FILE", "error", "The requested file type is not supported.")
      ]);
    }
    return result("not_found", normalizedQuery, [], [
      ...index.diagnostics,
      diagnostic("SYMBOL_NOT_FOUND", "info", "No matching symbol was found.")
    ]);
  }

  async resolveDirectDependencies(
    repository: RepositorySnapshot,
    symbol: ResolvedSymbol,
    scope: SymbolResolverScope
  ): Promise<ResolvedSymbol[]> {
    this.assertSymbolBinding(repository, symbol);
    const normalizedScope = this.normalizeScope(scope);
    const index = await this.buildIndex(repository, normalizedScope);
    const source = index.files.get(canonicalizeRepositoryRelativePath(symbol.filePath));
    if (source === undefined || !isReadable(source.filePath, normalizedScope.readablePaths, normalizedScope.forbiddenPaths)) {
      return deepFreeze([]);
    }
    const target = source.declarations.find((entry) => entry.declarationTextHash === symbol.declarationTextHash);
    if (target === undefined) return deepFreeze([]);
    const dependencies = new Map<string, InternalDeclaration>();
    for (const identifier of target.identifiers) {
      if (identifier === target.name) continue;
      const imported = source.imports.find((entry) => entry.localName === identifier);
      if (imported !== undefined && !imported.external && imported.targetPath !== undefined) {
        for (const declaration of this.resolveExport(index, imported.targetPath, imported.importedName, new Set())) {
          if (isReadable(declaration.filePath, normalizedScope.readablePaths, normalizedScope.forbiddenPaths)) {
            dependencies.set(`${declaration.filePath}:${declaration.start}:${declaration.kind}`, declaration);
          }
        }
      }
      for (const declaration of source.declarations) {
        if (
          declaration.name === identifier &&
          declaration !== target &&
          isReadable(declaration.filePath, normalizedScope.readablePaths, normalizedScope.forbiddenPaths)
        ) {
          dependencies.set(`${declaration.filePath}:${declaration.start}:${declaration.kind}`, declaration);
        }
      }
    }
    const values = [...dependencies.values()]
      .sort((left, right) => left.filePath.localeCompare(right.filePath) || left.start - right.start);
    const budget = validateBudget(normalizedScope.budget ?? this.budget);
    if (values.length > budget.maxSymbolsReturned) return deepFreeze([]);
    return deepFreeze(values.map((entry) => toResolved(repository, entry)));
  }

  async findReferencingTests(
    repository: RepositorySnapshot,
    symbol: ResolvedSymbol,
    scope: SymbolResolverScope
  ): Promise<string[]> {
    this.assertSymbolBinding(repository, symbol);
    const normalizedScope = this.normalizeScope(scope);
    const index = await this.buildIndex(repository, normalizedScope);
    const references = new Set<string>();
    for (const source of index.files.values()) {
      if (
        !isTestPath(source.filePath) ||
        !isReadable(source.filePath, normalizedScope.readablePaths, normalizedScope.forbiddenPaths)
      ) {
        continue;
      }
      for (const binding of source.imports) {
        if (binding.external || binding.targetPath === undefined) continue;
        if (
          binding.importedName === "*" &&
          !usesNamespaceMember(source.sourceFile, binding.localName, symbol.name)
        ) {
          continue;
        }
        const declarations = this.resolveExport(index, binding.targetPath, binding.importedName, new Set());
        if (declarations.some((entry) =>
          entry.filePath === symbol.filePath &&
          entry.declarationTextHash === symbol.declarationTextHash
        )) {
          references.add(source.filePath);
        }
      }
    }
    return deepFreeze([...references].sort());
  }

  private normalizeQuery(query: SymbolQuery): SymbolQuery {
    if (query === null || typeof query !== "object" || Array.isArray(query)) throw new TypeError("query must be an object.");
    if (typeof query.name !== "string" || query.name.trim() !== query.name || query.name.length === 0) {
      throw new TypeError("query.name must be a non-empty trimmed string.");
    }
    const readablePaths = normalizePaths(query.readablePaths);
    const forbiddenPaths = normalizePaths(query.forbiddenPaths);
    const candidatePaths = query.candidatePaths === undefined ? undefined : normalizePaths(query.candidatePaths);
    const importerPath = query.importerPath === undefined
      ? undefined
      : canonicalizeRepositoryRelativePath(query.importerPath);
    return cloneFreeze({
      name: query.name,
      ...(candidatePaths === undefined ? {} : { candidatePaths }),
      readablePaths,
      forbiddenPaths,
      ...(query.preferredKinds === undefined ? {} : { preferredKinds: [...new Set(query.preferredKinds)] }),
      ...(importerPath === undefined ? {} : { importerPath })
    });
  }

  private normalizeScope(scope: SymbolResolverScope): SymbolResolverScope {
    return cloneFreeze({
      readablePaths: normalizePaths(scope.readablePaths),
      forbiddenPaths: normalizePaths(scope.forbiddenPaths),
      ...(scope.budget === undefined ? {} : { budget: validateBudget(scope.budget) })
    });
  }

  private assertSymbolBinding(repository: RepositorySnapshot, symbol: ResolvedSymbol): void {
    if (
      symbol.schemaVersion !== RESOLVED_SYMBOL_SCHEMA_VERSION ||
      symbol.repositoryId !== repository.repositoryId ||
      symbol.commitSha !== repository.commitSha
    ) {
      throw new TypeError("Resolved symbol does not belong to the repository snapshot.");
    }
  }

  private async buildIndex(
    repository: RepositorySnapshot,
    scope: SymbolResolverScope,
    candidatePaths?: readonly string[]
  ): Promise<RepositoryIndex> {
    if (
      repository === null ||
      typeof repository !== "object" ||
      typeof repository.repositoryId !== "string" ||
      repository.repositoryId.length === 0 ||
      typeof repository.commitSha !== "string" ||
      repository.commitSha.length === 0 ||
      typeof repository.rootPath !== "string" ||
      !path.isAbsolute(repository.rootPath)
    ) {
      throw new TypeError("repository snapshot is invalid.");
    }
    const budget = validateBudget(scope.budget ?? this.budget);
    const root = await realpath(repository.rootPath);
    const supported: string[] = [];
    const unsupportedCandidates: string[] = [];
    const symlinkCandidates: string[] = [];
    const requested = candidatePaths === undefined ? null : new Set(candidatePaths);

    const visit = async (relativeDirectory: string): Promise<void> => {
      const absoluteDirectory = path.join(root, ...relativeDirectory.split("/").filter(Boolean));
      const entries = await readdir(absoluteDirectory, { withFileTypes: true });
      entries.sort((left, right) => left.name.localeCompare(right.name));
      for (const entry of entries) {
        const relative = relativeDirectory === "" ? entry.name : `${relativeDirectory}/${entry.name}`;
        const canonical = canonicalizeRepositoryRelativePath(relative);
        if (entry.isSymbolicLink()) {
          if (requested?.has(canonical)) symlinkCandidates.push(canonical);
          continue;
        }
        if (entry.isDirectory()) {
          if (!IGNORED_DIRECTORIES.has(entry.name)) await visit(canonical);
          continue;
        }
        if (!entry.isFile()) continue;
        if (languageFor(canonical) === null) {
          if (requested?.has(canonical)) unsupportedCandidates.push(canonical);
          continue;
        }
        supported.push(canonical);
      }
    };
    await visit("");

    if (requested !== null) {
      for (const requestedPath of requested) {
        const absolute = path.join(root, ...requestedPath.split("/"));
        try {
          const information = await lstat(absolute);
          if (information.isSymbolicLink() && !symlinkCandidates.includes(requestedPath)) {
            symlinkCandidates.push(requestedPath);
          } else if (information.isFile() && languageFor(requestedPath) === null) {
            unsupportedCandidates.push(requestedPath);
          }
        } catch {
          // A missing candidate remains a normal not_found result.
        }
      }
    }

    supported.sort();
    const files = new Map<string, ParsedSource>();
    let filesScanned = 0;
    let bytesRead = 0;
    for (const filePath of supported) {
      filesScanned += 1;
      if (filesScanned > budget.maxFilesScanned) {
        throw new ResolverBudgetError("SYMBOL_RESOLVER_FILE_BUDGET_EXCEEDED");
      }
      const absolute = path.join(root, ...filePath.split("/"));
      const actual = await realpath(absolute);
      if (actual !== absolute && !actual.startsWith(`${root}${path.sep}`)) {
        symlinkCandidates.push(filePath);
        continue;
      }
      const content = await readFile(absolute, "utf8");
      bytesRead += Buffer.byteLength(content);
      if (bytesRead > budget.maxBytesRead) {
        throw new ResolverBudgetError("SYMBOL_RESOLVER_BYTE_BUDGET_EXCEEDED");
      }
      const language = languageFor(filePath) as SupportedSymbolLanguage;
      const sourceFile = ts.createSourceFile(
        filePath,
        content,
        ts.ScriptTarget.Latest,
        true,
        scriptKindFor(filePath)
      );
      const bindings = extractModuleBindings(sourceFile);
      const declarations = extractDeclarations(repository, filePath, language, sourceFile);
      for (const binding of bindings.exports) {
        if (binding.specifier !== undefined) continue;
        for (const declaration of declarations) {
          if (declaration.name === binding.localName) {
            declaration.exported = true;
            if (binding.exportedName === "default") declaration.defaultExport = true;
          }
        }
      }
      files.set(filePath, {
        filePath,
        content,
        sourceFile,
        declarations,
        imports: bindings.imports,
        exports: bindings.exports,
        parseFailed: ((
          sourceFile as ts.SourceFile & { parseDiagnostics?: readonly ts.Diagnostic[] }
        ).parseDiagnostics?.length ?? 0) > 0
      });
    }
    const fileSet = new Set(files.keys());
    for (const source of files.values()) {
      for (const binding of [...source.imports, ...source.exports]) {
        if (binding.specifier !== undefined) {
          binding.targetPath = resolveModulePath(source.filePath, binding.specifier, fileSet);
        }
      }
    }
    return {
      repository: cloneFreeze(repository),
      files,
      unsupportedCandidates: [...new Set(unsupportedCandidates)].sort(),
      symlinkCandidates: [...new Set(symlinkCandidates)].sort(),
      diagnostics: []
    };
  }

  private resolveExport(
    index: RepositoryIndex,
    filePath: string,
    exportedName: string,
    visited: Set<string>
  ): InternalDeclaration[] {
    const key = `${filePath}:${exportedName}`;
    if (visited.has(key)) return [];
    visited.add(key);
    const source = index.files.get(filePath);
    if (source === undefined) return [];
    const direct = source.declarations.filter((entry) =>
      entry.exported &&
      (exportedName === "*" || (exportedName === "default" ? entry.defaultExport : entry.name === exportedName))
    );
    const resolved = [...direct];
    for (const binding of source.exports) {
      if (binding.targetPath === undefined) {
        if (exportedName === "*" || binding.exportedName === exportedName) {
          resolved.push(...source.declarations.filter((entry) => entry.name === binding.localName));
        }
        continue;
      }
      if (binding.exportAll && exportedName !== "default") {
        resolved.push(...this.resolveExport(index, binding.targetPath, exportedName, visited));
      } else if (exportedName === "*" || binding.exportedName === exportedName) {
        resolved.push(...this.resolveExport(index, binding.targetPath, binding.localName, visited));
      }
    }
    return resolved;
  }

  private externalDependencyDiagnostics(
    index: RepositoryIndex,
    declaration: InternalDeclaration
  ): SymbolResolutionDiagnostic[] {
    const source = index.files.get(declaration.filePath);
    if (source === undefined) return [];
    return source.imports
      .filter((binding) => binding.external && declaration.identifiers.has(binding.localName))
      .map(() => diagnostic(
        "SYMBOL_EXTERNAL_DEPENDENCY",
        "info",
        "The symbol directly references an external package dependency.",
        declaration.filePath
      ));
  }
}

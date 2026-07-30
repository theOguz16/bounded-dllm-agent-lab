import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  validateRealRepositoryCorpus,
  type RealRepositoryBenchmarkLimits,
  type RealRepositoryCorpusManifest
} from "../../../packages/product-runtime/src/real-repository-benchmark.js";
import { prepareRepository } from "./real-repository-snapshot.js";

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

const limits: RealRepositoryBenchmarkLimits = {
  maxRepositories: 8,
  maxCases: 64,
  maxFilesPerRepository: 30_000,
  maxBytesPerRepository: 256 * 1024 * 1024,
  maxSingleFileBytes: 4 * 1024 * 1024,
  maxTotalRuntimeMs: 30 * 60 * 1000
};
const corpusPath = path.resolve(argument("--corpus") ?? "benchmarks/real-repositories/corpus.json");
const cachePath = path.resolve(argument("--cache") ?? ".benchmark-cache/real-repositories");
const corpus = validateRealRepositoryCorpus(
  JSON.parse(await readFile(corpusPath, "utf8")) as RealRepositoryCorpusManifest
);
if (corpus.repositories.length > limits.maxRepositories || corpus.cases.length > limits.maxCases) {
  throw new Error("REAL_REPO_CORPUS_INVALID: corpus exceeds preparation limits.");
}
const prepared = [];
for (const repository of corpus.repositories) {
  prepared.push((await prepareRepository(cachePath, repository, limits)).identity);
}
console.log(JSON.stringify({ corpusId: corpus.corpusId, prepared }, null, 2));

#pragma once
#include <stdint.h>
#include <stddef.h>
#ifdef __cplusplus
extern "C" {
#endif
enum { GS_LIMIT=4096 };
typedef struct {
    uint64_t reads, bases, q20, q30, quality, first, last, names;
    uint64_t uniqueSample,uniqueCount,singletons;
    char *tally;
    uint64_t *composition, *cycleQuality, *cycleBases, *lengths, *phred;
} GSStats;
typedef int32_t (*GSWatch)(void*, int64_t, uint64_t);
int gs_scan(const char *path, int fasta, GSStats *s, GSWatch watch, void *context, char *message, int size);
void gs_release(GSStats *s);
int gs_inflate(const uint8_t *input, int n, uint8_t *output, int m);
#ifdef __cplusplus
}
#endif
#ifdef __cplusplus
extern "C" {
#endif
typedef struct {
    int bcMate, rangeMate, offset, start, end, limit;
    const char *barcodes, *left, *right, *outDir;
    int capture, qc, minMean, maxLow, maxN, fasta, minLen, maxLen;
    double maxEE;
} GSPlan;
typedef struct {
    uint64_t records, unknown, missing, ambiguous, filtered, inputBases, inputQ30;
    uint64_t byLength, byAmbiguity, byMean, byLow, byEE;
} GSFlow;
int gs_prepare(const char *a, const char *b, GSPlan plan, GSStats *groups, int capacity, GSFlow *flow, GSWatch watch, void *context, char *message, int size);
#ifdef __cplusplus
}
#endif

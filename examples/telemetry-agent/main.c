/*
 * telemetry-agent — documented impact scenario for QNX MCP Bridge.
 *
 * A small telemetry collector of the kind used in robotics/automotive stacks:
 * it samples a simulated joint angle at 100 Hz, aggregates min/max/mean, and
 * writes the stream to the QNX system log buffer with slog2 (QNX-native
 * logging, read back by the bridge via `target_logs source=slog2` →
 * `slog2info`). This closes the loop the bridge demonstrates end-to-end:
 *
 *   qnx_build → qnx_deploy → target_exec → target_logs (slog2)
 *
 * QNX-native APIs used (not plain POSIX):
 *   - slog2_register / slog2_get_default_buffer / slog2_create_buffer /
 *     slog2_string  (<slog2.h>)  — Neutrino system log buffer, read back on
 *     the host with slog2info (the bridge runs it for target_logs).
 * POSIX used only for process plumbing (printf, nanosleep).
 */
#include <slog2.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

#define SAMPLES_PER_SECOND 100
#define MAX_SAMPLES 500

static int64_t samples[MAX_SAMPLES];
static size_t sample_count = 0;

int main(void) {
    int rc;

    /* Attach to the default slog2 buffer set (QNX-specific). */
    rc = slog2_register("telemetry-agent", NULL, 0);
    if (rc != 0) {
        fprintf(stderr, "slog2_register failed: %d\n", rc);
        /* Continue: slog2_named_buffer fallback keeps the demo runnable. */
    }

    slog2_buffer_t buffer = slog2_get_default_buffer();
    if (buffer == NULL) {
        buffer = slog2_create_buffer("telemetry-agent", 16, SLOG2_ERROR);
    }
    if (buffer == NULL) {
        fprintf(stderr, "telemetry-agent: no slog2 buffer available\n");
        return 1;
    }

    slog2_string(buffer, SLOG2_INFO, "telemetry-agent: starting 100 Hz joint sampling");

    const struct timespec period = {
        .tv_sec = 0,
        .tv_nsec = 1000000000L / SAMPLES_PER_SECOND,
    };

    double sum = 0.0;
    int64_t min = INT64_MAX;
    int64_t max = INT64_MIN;

    for (size_t i = 0; i < MAX_SAMPLES; ++i) {
        /* Simulated joint encoder reading (micro-radians). */
        int64_t angle = (int64_t)(1000000.0 * __builtin_sin((double)i / 50.0) * 1000.0);
        samples[i] = angle;
        sample_count++;

        sum += (double)angle;
        if (angle < min) min = angle;
        if (angle > max) max = angle;

        if ((i + 1) % 100 == 0) {
            char line[160];
            snprintf(line, sizeof(line),
                     "telemetry: window=%zu mean=%.0f min=%lld max=%lld",
                     i + 1, sum / (double)(i + 1),
                     (long long)min, (long long)max);
            slog2_string(buffer, SLOG2_INFO, line);
        }

        nanosleep(&period, NULL);
    }

    slog2_string(buffer, SLOG2_NOTICE, "telemetry-agent: sampling window complete");
    printf("telemetry-agent: collected %zu samples (100 Hz, %.1f s window)\n",
           sample_count, (double)sample_count / SAMPLES_PER_SECOND);
    return 0;
}
# Research a basketball feed from your editor

Open [basketball-research.http](basketball-research.http) in an editor with an HTTP client. Send one request at a time. Both work without an account.

1. **What can I see today?** Send the preview request. On HTTP 200, compare `events_returned` with the number of entries in `events`. A count of zero describes this request. On HTTP 429, stop and check `Retry-After`.
2. **What period does the archive span?** Send the coverage request. Check the sport and source in `filters_applied`. When `coverage_scope.counts_and_dates` is `sport_source_intersection`, read the row count and date bounds for that pair. Games, markets and prices can be missing within that span.

To use a different sport or source, edit the variables at the top of the file. The preview supports its listed sports. Archive source keys can differ from bookmaker names in a preview.

For a project that needs priced rows for a specific market and date, [review the historical documentation](https://parlay-api.com/docs#historical). When you are ready for a keyed sample, [create a project API key](https://parlay-api.com/signup?utm_source=github&utm_medium=api_client&utm_campaign=api_client_research&utm_content=http_file) and check the applicable cost before sending it.

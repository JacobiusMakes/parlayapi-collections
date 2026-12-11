-- Bind the events JSON array first and the required bookmaker keys second.
WITH fixtures AS (
  SELECT game, position AS fixture_no
  FROM jsonb_array_elements($1::jsonb) WITH ORDINALITY AS f(game, position)
),
required AS (
  SELECT DISTINCT book_key
  FROM unnest($2::text[]) AS r(book_key)
  WHERE book_key IS NOT NULL AND btrim(book_key) <> ''
)
SELECT f.fixture_no, f.game->>'id' AS event_id, r.book_key,
       CASE
         WHEN jsonb_typeof(f.game->'id') IS DISTINCT FROM 'string'
              OR btrim(f.game->>'id') = '' THEN 'unknown fixture'
         WHEN jsonb_typeof(f.game->'bookmakers') IS DISTINCT FROM 'array'
           THEN 'unknown list'
         WHEN hits.matches > 1 THEN 'duplicate key'
         WHEN hits.unidentified > 0 THEN 'unknown identity'
         WHEN hits.matches = 1 THEN 'listed'
         ELSE 'absent'
       END AS book_state
FROM fixtures AS f
CROSS JOIN required AS r
CROSS JOIN LATERAL (
  SELECT count(*) FILTER (WHERE jsonb_typeof(book->'key') = 'string'
                             AND book->>'key' = r.book_key) AS matches,
         count(*) FILTER (WHERE jsonb_typeof(book->'key') IS DISTINCT FROM 'string'
                             OR btrim(book->>'key') = '') AS unidentified
  FROM jsonb_array_elements(
    CASE WHEN jsonb_typeof(f.game->'bookmakers') = 'array'
         THEN f.game->'bookmakers' ELSE '[]'::jsonb END
  ) AS b(book)
) AS hits
ORDER BY f.fixture_no, r.book_key;

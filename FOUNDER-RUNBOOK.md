# Publish the ParlayAPI collection on the Postman API Network

## Set up the public workspace

1. Sign in to the team that represents ParlayAPI. Check its existing public workspaces before creating one. A team admin can enable the team's public profile. [Postman public workspace documentation](https://learning.postman.com/docs/collaborating-in-postman/using-workspaces/public-workspaces)
2. From **Workspaces**, select **Create workspace**, choose a unique ParlayAPI name and select **Public**. If the team requires Community Manager review, the request stays pending until approved.
3. Use this workspace summary.

   > Try a fictional NFL moneyline in Postman, then explore sports odds and player-prop requests. The first example works without a ParlayAPI key. Live and historical coverage varies by sport, source, market and date.

4. Import [the single-request collection](postman/first-response.postman_collection.json) and [the repository collection](postman/ParlayAPI.postman_collection.json). Verify the shared `apiKey` value is empty. Send **Read a two-sided NFL moneyline** and inspect its three test results.
5. If you also include [the collection from parlay-api.com](https://parlay-api.com/collections/postman.json), use a distinct name and refer readers to [its own setup guide](https://parlay-api.com/postman). Its shared credential variable is `api_key`.
6. Open the public workspace URL signed out, follow its collection link and check the first request. Check [Postman Network search](https://www.postman.com/explore) separately and record the workspace URL and search result when each is visible.

## Optional polish

- **Run in Postman button:** in the workspace, open the collection, `Share > Via Run in Postman`, copy the markdown or HTML button, and add it to the site docs page and this repo's README.
- **Verified publisher:** Postman offers team verification for organizations (domain-based). Worth doing once ParlayAPI has a Postman team; it adds a checkmark on the listing.
- **Watch the metrics:** public workspaces show views and forks. Forks of the collection are a decent proxy for developer interest.

## Keeping it fresh

When the API or this repo changes:

1. Pull this repo, run `python3 tools/generate.py` if the catalog changed.
2. In Postman, `Import` the updated `postman/ParlayAPI.postman_collection.json` again and choose **Replace** when prompted, so the public listing keeps its URL, forks, and watchers.

## Verify the hosted MCP examples

The hosted Streamable HTTP client connects at `https://parlay-api.com/mcp/http`. Before publishing a new catalogue, initialize a session, list the tools and call `parlayapi_live_sports` without a key. Record the negotiated version and whether the selected sport appears. [First connection](https://github.com/JacobiusMakes/parlay-api-mcp#first-connection)

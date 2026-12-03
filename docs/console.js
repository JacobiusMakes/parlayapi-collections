(async function loadConsole() {
  const status = document.getElementById('status');
  status.hidden = false;
  status.textContent = 'Loading the two public operations…';
  try {
    const schemaURL = 'https://raw.githubusercontent.com/JacobiusMakes/parlayapi-collections/10c52aa304c6764a9a594008a31d31d48864a33a/openapi/sports-data-preview.json';
    const response = await fetch(schemaURL, {credentials: 'omit'});
    if (!response.ok) throw new Error('Schema unavailable');
    const spec = await response.json();
    SwaggerUIBundle({
      spec,
      dom_id: '#swagger-ui',
      docExpansion: 'list',
      defaultModelsExpandDepth: -1,
      supportedSubmitMethods: ['get'],
      tryItOutEnabled: true,
      persistAuthorization: false,
      validatorUrl: null,
      onComplete() { status.hidden = true; }
    });
  } catch {
    status.textContent = 'The console could not load. Open either direct response link above to run the request.';
  }
}());

(async function loadConsole() {
  const status = document.getElementById('status');
  status.hidden = false;
  status.textContent = 'Loading the two public operations…';
  try {
    const schemaURL = './sports-data-preview.json';
    const response = await fetch(schemaURL, {credentials: 'omit', integrity: 'sha384-2Km+2jMz8YTliZqhwXP9fohgZ8aBp77K4D56myqkOH7UQ/d4wKARn6lnszP9h6C4'});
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

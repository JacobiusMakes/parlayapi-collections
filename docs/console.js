(async function loadConsole() {
  const status = document.getElementById('status');
  status.hidden = false;
  status.textContent = 'Loading the two public operations…';
  try {
    const schemaURL = './sports-data-preview.json';
    const response = await fetch(schemaURL + '?v=1.1.0', {credentials: 'omit', integrity: 'sha384-Qs1/yyTH6LGfeu2QqyY6SggZtgm0SGAni7d+4MtkbT2eTqbGRPGewGlkL6GfTrR1'});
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

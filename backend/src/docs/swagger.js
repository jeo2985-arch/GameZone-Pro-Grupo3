'use strict';
const swaggerUi = require('swagger-ui-express');
const document = require('./openapi.json');

module.exports = function configureSwagger(app) {
    app.get('/api-docs/openapi.json', (req, res) => res.json(document));
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(document, {
        customSiteTitle: 'GameZone Pro | API REST',
        swaggerOptions: { persistAuthorization: false, docExpansion: 'none' }
    }));
};

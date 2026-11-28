# Node 18 se conserva por el requisito académico original.
FROM node:18-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY --chown=node:node src ./src
COPY --chown=node:node check-db.js test-api.js migrate-db.js ./
COPY --chown=node:node uploads/ ./uploads/
RUN mkdir -p /app/uploads && chown -R node:node /app/uploads
USER node
EXPOSE 3000
CMD ["sh", "-c", "node migrate-db.js && exec node src/server.js"]

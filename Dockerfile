FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
# Se instalan devDependencies para el build (esbuild) y luego se eliminan.
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build:prod && npm prune --omit=dev
ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "src/server/app.js"]

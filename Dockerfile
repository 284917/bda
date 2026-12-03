FROM node:20-alpine
ENV NODE_ENV=production PORT=8080
WORKDIR /app
COPY server.js ./
COPY index.html legal.html 404.html ./public/
COPY assets ./public/assets
USER node
EXPOSE 8080
CMD ["node", "server.js"]

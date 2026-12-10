FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY index.html server.mjs ./
COPY css ./css
COPY js ./js
COPY pages ./pages
ENV HOST=0.0.0.0 PORT=5500
USER node
EXPOSE 5500
CMD ["node", "server.mjs"]

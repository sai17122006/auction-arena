FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 ARENA_DATA_FILE=/data/rooms.json
COPY --chown=node:node server.js package.json players.json teams.json ./
COPY --chown=node:node public ./public
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
CMD ["node", "server.js"]

FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
ENV DB_FILE=/data/budget.db PORT=3001
VOLUME /data
EXPOSE 3001
CMD ["node", "--no-warnings", "src/index.js"]

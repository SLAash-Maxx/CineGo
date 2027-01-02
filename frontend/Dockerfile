FROM node:26-bookworm-slim AS build

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

ARG VITE_SEAT_CHECKOUT_ENABLED=false
ARG VITE_BOOKING_MOCK=false

ENV VITE_API_URL=/
ENV VITE_SEAT_CHECKOUT_ENABLED=${VITE_SEAT_CHECKOUT_ENABLED}
ENV VITE_BOOKING_MOCK=${VITE_BOOKING_MOCK}

RUN npm run build

FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html

COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
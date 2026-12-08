FROM rust:1.100-slim-bookworm AS builder

WORKDIR /app

# Dependencias del sistema para compilar
RUN apt-get update && apt-get install -y \
    pkg-config \
    libssl-dev \
    && rm -rf /var/lib/apt/lists/*

# Copiar solo los manifiestos primero para cachear dependencias
COPY Cargo.toml Cargo.lock ./

# Crear un main.rs dummy para precompilar dependencias (cache)
RUN mkdir src && echo "fn main() {}" > src/main.rs
RUN cargo build --release

# Borrar el dummy y copiar el código real
RUN rm -f target/release/deps/multilector* target/release/multilector
COPY src ./src
COPY static ./static

# Compilar binario final
RUN touch src/main.rs && cargo build --release

# Imagen final minimizada
FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copiar binario compilado y archivos estaticos
COPY --from=builder /app/target/release/multilector /app/multilector
COPY --from=builder /app/static /app/static

# Puerto configurable
ENV PORT=8080
ENV RUST_LOG=info

EXPOSE 8080

CMD ["/app/multilector"]

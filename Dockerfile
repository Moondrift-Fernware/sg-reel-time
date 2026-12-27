FROM node:22-bookworm-slim
# Fish helper. Remove this block for a much smaller app where people type the fish name.
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv ca-certificates && rm -rf /var/lib/apt/lists/* \
 && python3 -m venv /opt/fish && /opt/fish/bin/pip install --no-cache-dir torch==2.16.0 torchvision==0.29.2 --index-url https://download.pytorch.org/whl/cpu \
 && /opt/fish/bin/pip install --no-cache-dir open_clip_torch==4.3.0 numpy==2.4.6 pillow==13.0.0
WORKDIR /srv
COPY app/ .
RUN mkdir -p /keep/fish && chown -R node:node /keep
ENV PHONE=1 DB=/keep/fish.db CATCH_DB=/keep/catches.db BOOK_DB=/keep/book.db FISH_KIT=/keep/fish FISH_PYTHON=/opt/fish/bin/python
USER node
EXPOSE 4180
CMD ["node", "server.js"]

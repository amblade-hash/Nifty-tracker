# Use official lightweight Node image
FROM node:20-alpine

# Set working directory
WORKDIR /app

# Copy dependency manifests
COPY package*.json ./

# Install ALL dependencies (including devDependencies for Vite compilation)
RUN npm install

# Copy project source code
COPY . .

# Compile the React frontend assets (vite build output goes to dist/)
RUN npm run build

# Expose port (Hugging Face Spaces and many other hosts default to 7860 or 8080)
EXPOSE 7860

# Set environment variables
ENV PORT=7860
ENV NODE_ENV=production

# Start the Express server which serves the API and the compiled React files
CMD ["node", "server.js"]

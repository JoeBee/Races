'use strict';

const http = require("http");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");

// Content type mapping
const CONTENT_TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".bmp": "image/bmp",
  ".mpg": "video/mpeg",
  ".txt": "text/plain"
};

// Basic security headers
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'X-XSS-Protection': '1; mode=block'
};

const PORT = process.env.PORT || 3000;
const ROOT_DIR = path.resolve(__dirname);

const server = http.createServer((req, res) => {
  console.log(`${req.method} ${req.url}`);

  // Parse URL pathname safely (strip query string and decode percent-encoding)
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, `http://localhost:${PORT}`).pathname);
  } catch {
    res.writeHead(400, { "Content-Type": "text/html", ...SECURITY_HEADERS });
    res.end("<html><body><h1>400 Bad Request</h1></body></html>", "utf-8");
    return;
  }

  // Default to index.html for root (cross-platform, works on Windows and POSIX)
  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const filePath = path.resolve(ROOT_DIR, relativePath);

  // Prevent path traversal outside the project root
  const relToRoot = path.relative(ROOT_DIR, filePath);
  if (relToRoot.startsWith("..") || path.isAbsolute(relToRoot)) {
    res.writeHead(403, { "Content-Type": "text/html", ...SECURITY_HEADERS });
    res.end("<html><body><h1>403 Forbidden</h1></body></html>", "utf-8");
    return;
  }

  // Get file extension for content type
  const extname = path.extname(filePath).toLowerCase();
  const contentType = CONTENT_TYPES[extname] || "application/octet-stream";

  // Read and serve the file
  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === "ENOENT" || err.code === "EISDIR") {
        // File not found (or directory requested)
        console.error(`File not found: ${filePath}`);
        fs.readFile(path.join(ROOT_DIR, "404.html"), (err404, content404) => {
          if (err404) {
            // 404 page not found, fallback to basic response
            console.error(`404 page not found: ${err404.code}`);
            res.writeHead(404, { "Content-Type": "text/html", ...SECURITY_HEADERS });
            res.end("<html><body><h1>404 Not Found</h1></body></html>", "utf-8");
          } else {
            res.writeHead(404, { "Content-Type": "text/html", ...SECURITY_HEADERS });
            res.end(content404);
          }
        });
      } else {
        // Server error
        console.error(`Server error: ${err.code} for ${filePath}`);
        console.error(`Error details: ${err.message}`);
        console.error(`Stack trace: ${err.stack}`);
        res.writeHead(500, { "Content-Type": "text/html", ...SECURITY_HEADERS });
        res.end("<html><body><h1>500 Internal Server Error</h1></body></html>", "utf-8");
      }
    } else {
      // Successful response (don't aggressively cache app shell/data during local dev)
      const noCacheExts = [".html", ".js", ".css", ".json"];
      res.writeHead(200, {
        "Content-Type": contentType,
        "Cache-Control": noCacheExts.includes(extname) ? "no-cache" : "max-age=86400",
        ...SECURITY_HEADERS
      });
      res.end(content);
    }
  });
});

server.listen(PORT, () => {
  const url = `http://localhost:${PORT}`;
  console.log(`Server is running on ${url}`);
  
  // Open Chrome browser automatically
  const platform = process.platform;
  let command;
  
  if (platform === 'win32') {
    // Windows: Use start command with chrome, which will find Chrome if installed
    // If Chrome is not found, it will fall back to default browser
    command = `start "" "${url}"`;
    
    // Try to use Chrome specifically if available
    const chromePaths = [
      process.env.LOCALAPPDATA + '\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
    ];
    
    // Check if Chrome exists and use it, otherwise use default browser
    for (const chromePath of chromePaths) {
      if (fs.existsSync(chromePath)) {
        command = `"${chromePath}" "${url}"`;
        break;
      }
    }
  } else if (platform === 'darwin') {
    // macOS
    command = `open -a "Google Chrome" "${url}"`;
  } else {
    // Linux
    command = `google-chrome "${url}" || chromium-browser "${url}" || xdg-open "${url}"`;
  }
  
  exec(command, (error) => {
    if (error) {
      console.log(`Note: Could not automatically open browser. Please navigate to ${url}`);
      console.log(`Error: ${error.message}`);
    } else {
      console.log(`Opening ${url} in browser...`);
    }
  });
});

// Handle shutdown gracefully
process.on('SIGINT', () => {
  console.log('Server shutting down...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

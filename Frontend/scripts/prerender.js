const fs = require("fs");
const http = require("http");
const path = require("path");
const puppeteer = require("puppeteer-core");

const BUILD_DIR = path.join(__dirname, "..", "build");
const PORT = Number(process.env.PRERENDER_PORT || 4179);
const API_BASE = (process.env.REACT_APP_BACKEND_URL || process.env.PRERENDER_API_URL || "http://localhost:5000").replace(/\/$/, "");
const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const CONCURRENCY = 3;

const STATIC_ROUTES = [
  { path: "/", waitFor: "h1" },
  { path: "/exams", waitFor: "h1" },
  { path: "/calendar", waitFor: "h1" },
  { path: "/admit-cards", waitFor: "h1" },
  { path: "/results", waitFor: "h1" },
  { path: "/about", waitFor: "h1" },
  { path: "/how-it-works", waitFor: "h1" },
  { path: "/privacy", waitFor: "h1" },
  { path: "/terms", waitFor: "h1" },
  { path: "/disclaimer", waitFor: "h1" },
  { path: "/contact", waitFor: "h1" },
];

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain",
  ".xml": "application/xml",
  ".woff2": "font/woff2",
};

const sendFile = (res, filePath) => {
  const ext = path.extname(filePath);
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
};

const startServer = () =>
  new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const candidates = [
        path.join(BUILD_DIR, urlPath),
        path.join(BUILD_DIR, urlPath, "index.html"),
        path.join(BUILD_DIR, `${urlPath}.html`),
      ];
      const file = candidates.find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
      if (file) return sendFile(res, file);
      return sendFile(res, path.join(BUILD_DIR, "index.html"));
    });
    server.listen(PORT, "127.0.0.1", () => resolve(server));
  });

const fetchExamRoutes = async () => {
  const routes = [];
  let page = 1;
  let totalPages = 1;
  do {
    const response = await fetch(`${API_BASE}/api/v1/exams?page=${page}&limit=100`);
    if (!response.ok) {
      throw new Error(`Exam API returned ${response.status}. Start the backend before prerendering.`);
    }
    const data = await response.json();
    if (!Array.isArray(data.exams) || data.exams.length === 0) {
      throw new Error("Exam API returned no exams. Prerender needs live exam data.");
    }
    data.exams.forEach((exam) => {
      if (exam._id && exam.examName) {
        routes.push({ path: `/exam/${exam._id}`, waitFor: "h1", expect: exam.examName });
      }
    });
    totalPages = data.totalPages || 1;
    page += 1;
  } while (page <= totalPages);
  return routes;
};

const outputPathFor = (routePath) => {
  if (routePath === "/") return path.join(BUILD_DIR, "index.html");
  return path.join(BUILD_DIR, routePath.replace(/^\//, ""), "index.html");
};

const renderRoute = async (browser, route) => {
  const page = await browser.newPage();
  try {
    await page.goto(`http://127.0.0.1:${PORT}${route.path}`, {
      waitUntil: "networkidle0",
      timeout: 45000,
    });
    await page.waitForSelector(route.waitFor, { timeout: 20000 });
    if (route.expect) {
      await page.waitForFunction(
        (text) => document.body && document.body.innerText.includes(text),
        { timeout: 20000 },
        route.expect
      );
    }
    const html = await page.content();
    const visible = html
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
    if (route.expect && !visible.includes(route.expect)) {
      throw new Error(`Rendered HTML is missing "${route.expect}"`);
    }
    const out = outputPathFor(route.path);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, html);
  } finally {
    await page.close();
  }
};

const runPool = async (browser, routes) => {
  let index = 0;
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (index < routes.length) {
      const current = routes[index];
      index += 1;
      await renderRoute(browser, current);
      process.stdout.write(`Prerendered ${current.path}\n`);
    }
  });
  await Promise.all(workers);
};

const main = async () => {
  if (!fs.existsSync(path.join(BUILD_DIR, "index.html"))) {
    throw new Error("build/index.html is missing. Run the React build before prerendering.");
  }
  if (!fs.existsSync(CHROME)) {
    throw new Error(`Chrome was not found at ${CHROME}. Set CHROME_PATH to your Chrome binary.`);
  }

  const examRoutes = await fetchExamRoutes();
  const routes = [...STATIC_ROUTES, ...examRoutes];
  const server = await startServer();
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu"],
  });

  try {
    await runPool(browser, routes);
    console.log(`Prerendered ${routes.length} pages into Frontend/build.`);
  } finally {
    await browser.close();
    server.close();
  }
};

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});

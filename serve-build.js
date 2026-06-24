const express = require("express");
const path = require("path");
const app = express();
const port = process.env.PORT || 3000;

// Serve static files from the React app build directory
app.use(express.static(path.join(__dirname, "build")));

// Catch all handler: send back React's index.html file for any non-API routes
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "build", "index.html"));
});

// Handle all other routes
app.use((req, res) => {
  res.sendFile(path.join(__dirname, "build", "index.html"));
});

const host = process.env.HOST || "0.0.0.0";

app.listen(port, host, () => {
  console.log(`Server is running on http://${host}:${port}`);
  if (host === "0.0.0.0") {
    console.log(`Also accessible on: http://localhost:${port}`);
    // Try to get external IP
    const os = require("os");
    const networkInterfaces = os.networkInterfaces();
    Object.keys(networkInterfaces).forEach((interfaceName) => {
      const addresses = networkInterfaces[interfaceName];
      addresses.forEach((address) => {
        if (address.family === "IPv4" && !address.internal) {
          console.log(`External access: http://${address.address}:${port}`);
        }
      });
    });
  }
});

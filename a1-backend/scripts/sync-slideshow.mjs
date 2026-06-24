import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const slideshowJsonPath = path.join(__dirname, '..', '..', 'slideshow.json');
const slideshowsDir = path.join(__dirname, '..', 'uploads', 'slideshows');

console.log('???? Syncing slideshow.json with physical files...\n');

// Read current slideshow.json
let slideshowData = { images: [], usedNumbers: [] };
try {
  if (fs.existsSync(slideshowJsonPath)) {
    const raw = fs.readFileSync(slideshowJsonPath, 'utf8');
    slideshowData = JSON.parse(raw);
  }
} catch (err) {
  console.error('??? Error reading slideshow.json:', err.message);
  process.exit(1);
}

console.log(`???? Current entries in slideshow.json: ${slideshowData.images.length}`);

// Get physical files
let physicalFiles = [];
try {
  if (fs.existsSync(slideshowsDir)) {
    physicalFiles = fs.readdirSync(slideshowsDir)
      .filter(f => /\.(jpg|jpeg|png|gif|webp)$/i.test(f))
      .map(f => `slideshows/${f}`);
  }
} catch (err) {
  console.error('??? Error reading slideshows directory:', err.message);
  process.exit(1);
}

console.log(`???? Physical files found: ${physicalFiles.length}\n`);

// Find entries that don't have physical files
const missingFiles = slideshowData.images.filter(img => {
  const filePath = path.join(__dirname, '..', 'uploads', img.filename);
  return !fs.existsSync(filePath);
});

if (missingFiles.length > 0) {
  console.log('???????  Removing entries without physical files:');
  missingFiles.forEach(img => {
    console.log(`   - ${img.filename}`);
  });
  console.log('');
}

// Keep only entries that have physical files
const validImages = slideshowData.images.filter(img => {
  const filePath = path.join(__dirname, '..', 'uploads', img.filename);
  return fs.existsSync(filePath);
});

// Remove duplicates (same filename multiple times)
const uniqueImages = [];
const seenFilenames = new Set();

validImages.forEach(img => {
  if (!seenFilenames.has(img.filename)) {
    uniqueImages.push(img);
    seenFilenames.add(img.filename);
  }
});

if (validImages.length !== uniqueImages.length) {
  console.log(`???? Removed ${validImages.length - uniqueImages.length} duplicate entries\n`);
}

// Renumber images
const renumberedImages = uniqueImages.map((img, index) => ({
  filename: img.filename,
  number: index + 1
}));

// Update slideshow.json
const newSlideshowData = {
  images: renumberedImages,
  usedNumbers: renumberedImages.map((_, i) => i + 1)
};

try {
  fs.writeFileSync(slideshowJsonPath, JSON.stringify(newSlideshowData, null, 2));
  console.log('??? slideshow.json updated successfully!');
  console.log(`???? Final count: ${renumberedImages.length} slides\n`);
  
  if (renumberedImages.length > 0) {
    console.log('???? Current slides:');
    renumberedImages.forEach((img, i) => {
      console.log(`   ${i + 1}. ${img.filename}`);
    });
  }
} catch (err) {
  console.error('??? Error writing slideshow.json:', err.message);
  process.exit(1);
}

console.log('\n??? Sync completed!');

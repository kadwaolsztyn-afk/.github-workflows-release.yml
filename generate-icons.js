import fs from 'fs';
import path from 'path';
import svg2img from 'svg2img';
import pngToIco from 'png-to-ico';

const svgPath = path.join(process.cwd(), 'public', 'logo.svg');
const publicPngPath = path.join(process.cwd(), 'public', 'icon.png');
const publicIcoPath = path.join(process.cwd(), 'public', 'icon.ico');

const buildDir = path.join(process.cwd(), 'build');
const buildPngPath = path.join(buildDir, 'icon.png');
const buildIcoPath = path.join(buildDir, 'icon.ico');

console.log('Generating high-quality multi-size Windows program icons...');

// Ensure build directory exists
if (!fs.existsSync(buildDir)) {
  fs.mkdirSync(buildDir, { recursive: true });
}

// Promisified svg2img
function convertSvgToPng(width, height, outputPath) {
  return new Promise((resolve, reject) => {
    svg2img(svgPath, {
      resvg: {
        fitTo: {
          mode: 'width',
          value: width
        }
      }
    }, function (error, buffer) {
      if (error) {
        reject(error);
      } else {
        fs.writeFileSync(outputPath, buffer);
        resolve(outputPath);
      }
    });
  });
}

async function main() {
  try {
    // 1. Generate PNGs in multiple standard Windows icon sizes
    const sizes = [16, 32, 48, 256];
    const pngFiles = [];

    for (const size of sizes) {
      const outputPath = path.join(buildDir, `icon_${size}.png`);
      await convertSvgToPng(size, size, outputPath);
      pngFiles.push(outputPath);
      console.log(`Generated build/icon_${size}.png`);
    }

    // Also write the main 256x256 PNG to public/icon.png and build/icon.png for general use
    fs.copyFileSync(path.join(buildDir, 'icon_256.png'), publicPngPath);
    fs.copyFileSync(path.join(buildDir, 'icon_256.png'), buildPngPath);
    console.log('Copied 256x256 PNG to public/icon.png and build/icon.png');

    // 2. Convert all sizes to a single multi-resolution ICO file using png-to-ico
    // Passing the array of PNG file paths creates an ICO containing all sizes.
    console.log('Combining all sizes into a multi-resolution ICO...');
    const icoBuffer = await pngToIco(pngFiles);

    // Save ICO to public and build directories
    fs.writeFileSync(publicIcoPath, icoBuffer);
    fs.writeFileSync(buildIcoPath, icoBuffer);

    // 3. Convert only small sizes (16, 32, 48) for installer/uninstaller ICOs to prevent makensis invalid icon size error
    console.log('Combining small sizes [16, 32, 48] into installer and uninstaller ICOs...');
    const installerPngFiles = pngFiles.filter(file => !file.endsWith('icon_256.png'));
    const installerIcoBuffer = await pngToIco(installerPngFiles);
    fs.writeFileSync(path.join(buildDir, 'installerIcon.ico'), installerIcoBuffer);
    fs.writeFileSync(path.join(buildDir, 'uninstallerIcon.ico'), installerIcoBuffer);

    console.log('Successfully generated public/icon.ico, build/icon.ico (with sizes 16, 32, 48, 256px) and specialized installer/uninstaller icons (with sizes 16, 32, 48px)!');

    // Clean up temporary size-specific PNG files to keep the directory clean
    for (const file of pngFiles) {
      // Keep icon_256.png as build/icon.png, delete the rest if desired
      // To prevent clutter, we delete the temporary files except build/icon.png
      if (!file.endsWith('icon_256.png')) {
        fs.unlinkSync(file);
      }
    }
    console.log('Cleaned up temporary icon size files.');
    console.log('Icon generation complete!');
  } catch (err) {
    console.error('Error during icon generation:', err);
    process.exit(1);
  }
}

main();

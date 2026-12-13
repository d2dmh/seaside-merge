// Run after build.py. Build the same game with a single document request, even
// when the embedded browser rejects WebP or drops its secondary image requests.
const fs = require('node:fs'),
  path = require('node:path');
const sharp = require('sharp'),
  esbuild = require('esbuild');
const read = (p) => fs.readFileSync(path.join(__dirname, p));
const file = read('index.html').toString();
const jsStart = file.indexOf('window.SPRITES = ');
const jsEnd = file.indexOf('</script>', jsStart);
const body = file.indexOf('// ===== data.js', jsStart);
if (jsStart < 0 || body < jsStart || jsEnd < body) throw new Error('Unknown HTML layout');
const sprites = JSON.parse(file.slice(jsStart + 'window.SPRITES = '.length, file.indexOf(';\n', jsStart)));
const icon = 'data:image/png;base64,' + read('icon-192.png').toString('base64');
const keys = Object.keys(sprites);
sharp.cache(false);
sharp.concurrency(1);
async function pack(key) {
  const img = sharp(read(sprites[key]));
  const meta = await img.metadata();
  const alpha = meta.hasAlpha;
  const size = alpha
    ? /^(face|cust_|pet_|gen_|indoor|build|decor|avatar|char|sky-boss|falcon_|slot_cabinet|award)/.test(key)
      ? 126
      : 88
    : /^(harbor-route|baymap|cottage)/.test(key)
      ? 868
      : Math.max(meta.width, meta.height) > 512
        ? 638
        : 128;
  img.resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true });
  const bytes = alpha
    ? await img.png({ palette: true, colours: 96, dither: 0.35, effort: 2, compressionLevel: 8 }).toBuffer()
    : await img.jpeg({ quality: 68, optimiseCoding: true }).toBuffer();
  sprites[key] = 'data:image/' + (alpha ? 'png' : 'jpeg') + ';base64,' + bytes.toString('base64');
}
async function build() {
  for (let i = 0; i < keys.length; i += 4) await Promise.all(keys.slice(i, i + 4).map(pack));
  let front = file
    .slice(0, jsStart)
    .replace(/\n  <!--WX_START-->[\s\S]*?<!--WX_END-->/, '')
    .replace(/\n  <link rel="manifest"[^>]*>/, '')
    .replaceAll('href="icon-192.png"', 'href="' + icon + '"')
    .replace(/assets\/([\w-]+)\.webp/g, (_, key) => sprites[key])
    .replace(
      '<body>',
      '<body><div id="mobile-loading" style="position:fixed;inset:0;z-index:2147483647;background:#075b69;color:#ffefb9;display:grid;place-items:center;font:700 18px system-ui">海滨假日集市　·　装船中</div>',
    );
  const { code } = esbuild.transformSync(file.slice(body, jsEnd), {
    charset: 'utf8',
    target: 'es2018',
    minify: true,
    legalComments: 'none',
    supported: { 'inline-script': false },
  });
  const compatibility = read('src/wechat-compat.js').toString();
  const content =
    front +
    compatibility +
    '\n</script><script>\nwindow.SPRITES=' +
    JSON.stringify(sprites) +
    ';\n' +
    code +
    file.slice(jsEnd);
  if (/assets\/[\w-]+\.webp/.test(content)) throw new Error('External images left');
  fs.writeFileSync(path.join(__dirname, 'wechat.html'), content);
  console.log('Wechat build', keys.length, 'embedded PNG/JPEG images', Buffer.byteLength(content), 'bytes');
}
build().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

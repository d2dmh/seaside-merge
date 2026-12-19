// Build a fast entry plus a self-contained image fallback for older webviews.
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
const lazy = { ...sprites };
// Keep the first map and starter board usable without any image requests.
const starter = new Set((
  'yard dock cafe board plank hud0 gear ui_chest extra6 extra7 extra8 ui_book ui_bolt ui_coin ui_gem ' +
  'hud1 cust_raccoon shell_3 ui_check shell_2 shell_4 gen_shell ui_crown_star shell_1 harbor-route souvenir0 souvenir3'
).split(' '));
const keys = Object.keys(sprites);
// Random customers can be waiting or ready when the board first renders.
for (const key of keys) {
  const face = /^face(\d+)$/.exec(key);
  if (key.startsWith('cust_') || (face && [0, 3].includes(Number(face[1]) % 4))) starter.add(key);
}
sharp.cache(false);
sharp.concurrency(1);
async function pack(key) {
  const img = sharp(read(sprites[key]));
  const meta = await img.metadata();
  const alpha = meta.hasAlpha;
  const size = /^(walker|swing|host|duck)-coast$/.test(key) ? 512 : alpha
    ? /^(face|cust_|pet_|gen_|indoor|build|decor|avatar|char|sky-boss|falcon_|slot_cabinet|award)/.test(key)
      ? 126
      : 88
    : /^(harbor-route|baymap|cottage|.*-coast|scene-(?:coral-reef|hot-spring|night-market))/.test(key)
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
  const front = file
    .slice(0, jsStart)
    .replace(/\n  <!--WX_START-->[\s\S]*?<!--WX_END-->/, '')
    .replace(/\n  <link rel="manifest"[^>]*>/, '')
    .replace(/\n  <link rel="(?:apple-touch-)?icon"[^>]*>/g, '')
    .replace(/assets\/([\w-]+)\.webp/g, (_, key) => sprites[key])
    .replace('  <style>', ' </head><body>' + read('src/wechat-loading.html').toString() + '<style>')
    .replace('</style>\n</head>\n<body>', '</style>');
  const { code } = esbuild.transformSync(file.slice(body, jsEnd), {
    charset: 'utf8',
    target: 'es2018',
    minify: true,
    legalComments: 'none',
    supported: { 'inline-script': false },
  });
  const compatibility = read('src/wechat-compat.js').toString();
  for (const key of starter) {
    if (!sprites[key]) throw new Error('Missing starter image ' + key);
    lazy[key] = sprites[key];
  }
  function write(name, images) {
    const content =
      front +
      compatibility +
      '\n</script><script>\nwindow.SPRITES=' +
      JSON.stringify(images) +
      ';\n' +
      code +
      file.slice(jsEnd);
    fs.writeFileSync(path.join(__dirname, name), content);
    console.log(name, Buffer.byteLength(content), 'bytes');
  }
  write('wechat.html', lazy);
  write('wechat-full.html', sprites);
}
build().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

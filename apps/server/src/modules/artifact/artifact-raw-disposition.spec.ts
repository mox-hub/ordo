import { uploadFileName } from './artifact-upload.controller';
import { artifactDisposition, resolveDisposition } from './artifact.controller';

/**
 * raw 端点 Content-Disposition 白名单单测（CAP-A-32 / GAP-T-75）：
 * 图片/PDF/文本 inline；svg/HTML 一律 attachment（XSS 面）；未知二进制 attachment。
 */
describe('resolveDisposition 预览白名单', () => {
  it('白名单类型 inline', () => {
    expect(resolveDisposition('image/png')).toBe('inline');
    expect(resolveDisposition('image/jpeg')).toBe('inline');
    expect(resolveDisposition('application/pdf')).toBe('inline');
    expect(resolveDisposition('text/plain')).toBe('inline');
    expect(resolveDisposition('text/markdown')).toBe('inline');
  });

  it('svg 因内联脚本面强制 attachment', () => {
    expect(resolveDisposition('image/svg+xml')).toBe('attachment');
  });

  it('HTML 族强制 attachment', () => {
    expect(resolveDisposition('text/html')).toBe('attachment');
    expect(resolveDisposition('application/xhtml+xml')).toBe('attachment');
  });

  it('未知/缺失类型 attachment', () => {
    expect(resolveDisposition('application/octet-stream')).toBe('attachment');
    expect(resolveDisposition('application/zip')).toBe('attachment');
    expect(resolveDisposition(null)).toBe('attachment');
  });
});

describe('产物中文文件名', () => {
  it('处理浏览器 multipart 文件名，保留原生 Unicode 和非 UTF-8 的重音字符', () => {
    const name = '结算复测清单.md';
    expect(uploadFileName(Buffer.from(name).toString('latin1'))).toBe(name);
    expect(uploadFileName(name)).toBe(name);
    expect(uploadFileName('café.md')).toBe('café.md');
  });
  it('响应头仅含可打印 ASCII，支持中文和特殊符号，保持原有的预览白名单', () => {
    const value = artifactDisposition('text/markdown', "复测 (1)'清单.md");
    expect(value).toMatch(/^inline; [\x20-\x7e]+$/);
    expect(decodeURIComponent(value.split("UTF-8''")[1])).toBe(
      "复测 (1)'清单.md",
    );
    expect(artifactDisposition('text/html', 'a"\r\nb.html')).toMatch(
      /^attachment; filename="a___b.html"/,
    );
  });
});

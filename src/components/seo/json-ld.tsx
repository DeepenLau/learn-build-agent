import { serializeJsonLd, type JsonLdObject } from '@/lib/seo/json-ld';

/** 服务端输出 JSON-LD 结构化数据；传入数组时分别渲染为独立的 script 标签。 */
export function JsonLd({ data }: { data: JsonLdObject | JsonLdObject[] }) {
  const items = Array.isArray(data) ? data : [data];
  return (
    <>
      {items.map((item, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(item) }}
        />
      ))}
    </>
  );
}

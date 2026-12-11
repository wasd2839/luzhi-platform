# 噜之开发 · 平台程序

自托管的开发资源目录，支持检索、浏览、参考文件和私有分享。

## 本地运行

需要 Node.js 22 或更高版本。项目使用内置模块。

    npm start

本机入口为 http://127.0.0.1:4317/。本地运行时会在 .state/keys/ 生成独立的分享凭据。

## 导入资源

仓库只包含平台程序和一份最小示例。私有组件和私有接入提示词存放在自己管理的资源目录中。设置 RESOURCE_DIR 指向该目录，再添加 JSON 文件。字段结构见 resources/example.json。

组件预览可在资源中指定 live_preview，URL 为 /native/标识/入口.html。预览所需的 HTML、CSS 和 JavaScript 应放在同一资源的 files 数组中，并用相对路径引用。

## 访问与分享

- 公开目录元数据由 /catalog.json 提供。
- 使用 Bearer 密钥访问 /api/v1/resources 和资源详情。密钥通过 npm run key:create -- 名称 生成。
- 私有分享链接仅用于授权接收方读取资源。可以通过 KEY_DIR 指定凭据存储位置。
- 接入自己的门户时，可通过 LUZHI_PORTAL_CONFIG 指定不公开的配置文件。文件包含 portalUrl 和 64 位十六进制的内部 key。组件库绑定回环地址，由门户验证访问。

## 许可证

平台程序采用 MIT 许可证。导入资源的许可由相应的权利人负责。

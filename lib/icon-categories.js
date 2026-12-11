// The first tag in each icon catalog identifies its primary use.
export const iconGroups = [
  { name: "导航与方向图标", term: "Navigation Icons", tags: ["navigation", "arrows", "cursors"] },
  { name: "编辑与布局图标", term: "Editing Icons", tags: ["design", "layout", "text", "tools", "shapes"] },
  { name: "文件与数据图标", term: "File and Data Icons", tags: ["files", "charts", "math", "development", "science"] },
  { name: "消息与账户图标", term: "Communication Icons", tags: ["mail", "communication", "social", "account"] },
  { name: "状态与时间图标", term: "Status and Time Icons", tags: ["time", "notifications", "security"] },
  { name: "设备与媒体图标", term: "Device and Media Icons", tags: ["devices", "connectivity", "multimedia", "photography", "gaming"] },
  { name: "生活与环境图标", term: "Everyday Icons", tags: ["accessibility", "medical", "home", "food-beverage", "weather", "finance", "transportation", "buildings", "sustainability", "emoji", "sports"] },
  { name: "图标动效", term: "Icon Effects", tags: [] },
];

const groupByTag = new Map(iconGroups.flatMap(({name, tags}) => tags.map(tag => [tag, name])));
export const iconGroup = tags => groupByTag.get(tags[0]) ?? "图标动效";

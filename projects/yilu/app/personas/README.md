# 私有人设接入目录

本脱敏包不包含任何人设正文，也没有内置示例角色。

接入者应在自己的私有环境中添加 `personas/<id>.md`，然后在 `data/config.json` 中把 `defaultPersona` 或 `webPersona` 设为对应文件名。人设文件不得提交到共享仓库。

文件格式由 `src/persona.js` 解析：可选 YAML front matter 支持 `title` 和 `description`，正文作为私有 system prompt。文件名只允许字母、数字、下划线和连字符。

未添加人设时，服务仍可启动并使用通用模型聊天；状态接口会显示无人设。

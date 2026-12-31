const table = 'role="presentation" border="0" cellspacing="0" cellpadding="0"'
const font = "font-family:Lora,Georgia,'Times New Roman',serif;"

// Adjacent spans keep a single text selection without table-cell separators.
function otp(simple) {
  const fallback = '<span style="display:inline-block;background-color:#fff7e6;border:1px solid #344322;border-radius:9px;padding:8px 12px;letter-spacing:4px;font-size:30px;line-height:40px;overflow-wrap:anywhere">{{ .Token }}</span>'
  if (simple) return fallback

  const digits = Array.from({ length: 6 }, (_, i) =>
    `<span class="digit"
                  style="display:inline-block;width:13.5%;margin:0 1%;border:1px solid #344322;border-radius:9px;background-color:#fff7e6;font-size:32px;line-height:48px;text-align:center">{{ slice .Token ${i} ${i + 1} }}</span>`
  ).join('')
  return `{{ if eq (len .Token) 6 }}${digits}{{ else }}${fallback}{{ end }}`
}

function header(base) {
  const wordmark = `class="brand" align="center" style="padding:18px 0;${font}font-weight:bold;font-size:24px;line-height:34px;color:#18351d"`
  if (!base) return `<tr><td ${wordmark}>MonerKhata</td></tr>`

  return `<tr><td>
              <table ${table} width="100%">
                <tr>
                  <td width="10%"></td>
                  <td ${wordmark}>
                    <table ${table} align="center">
                      <tr>
                        <td style="padding-right:7px"><img class="logo" src="${base}/monerkhata-logo.png" width="46" height="35" alt="" style="display:block;border:0"></td>
                        <td class="brand" style="${font}font-size:24px;line-height:34px;font-weight:bold;color:#18351d">MonerKhata</td>
                      </tr>
                    </table>
                  </td>
                  <td width="10%" align="right" valign="top"><img class="ribbon" src="${base}/bookmark.png" width="19" height="40" alt="" style="display:block;border:0"></td>
                </tr>
              </table>
            </td></tr>`
}

function notebook(base) {
  const rule = '<tr><td class="rule" height="17" style="height:17px;font-size:1px;line-height:1px;border-bottom:1px solid #d7be95">&nbsp;</td></tr>'
  if (!base) return `<table ${table} width="100%">${rule.repeat(4)}</table>`
  return `<table ${table} width="100%" style="table-layout:fixed">
                <tr>
                  <td width="25%" valign="bottom"><img src="${base}/botanical-illustration.png" width="130" height="201" alt="" style="display:block;width:100%;height:auto;border:0"></td>
                  <td valign="middle" style="padding-left:3%">
                    <table ${table} width="100%">${rule.repeat(6)}</table>
                  </td>
                </tr>
              </table>`
}

export function layout(message, { simple = false, base } = {}) {
  const paper = base ? `background-image:url('${base}/paper-texture.jpg');background-repeat:repeat;` : ''
  const clock = base ? `<img src="${base}/clock.png" width="24" height="24" alt="" style="vertical-align:middle;border:0;margin-right:8px">` : ''
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="format-detection" content="telephone=no">
  <title>${message.subject}</title>
  <style>
    @media screen and (max-width: 350px) {
      .heading { font-size:23px !important; line-height:30px !important; }
    }
    @media screen and (min-width: 360px) {
      .logo { width:60px !important; height:46px !important; }
      .ribbon { width:24px !important; height:51px !important; }
      .brand { font-size:28px !important; }
    }
    @media screen and (min-width: 520px) {
      .logo { width:81px !important; height:62px !important; }
      .ribbon { width:34px !important; height:72px !important; }
      .brand { font-size:36px !important; line-height:46px !important; }
      .heading { font-size:38px !important; line-height:46px !important; }
      .description { font-size:20px !important; line-height:27px !important; }
      .digit { font-size:46px !important; line-height:70px !important; }
      .rule { height:24px !important; }
      .security { font-size:17px !important; line-height:24px !important; }
      .footer { font-size:15px !important; line-height:21px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#f4e8d2;${font}color:#18351d;-webkit-text-size-adjust:100%">
  <div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;mso-hide:all">${message.preview}</div>
  <table ${table} width="100%" bgcolor="#f4e8d2">
    <tr><td align="center" style="padding:12px 8px">
      <table ${table} width="100%" align="center" style="max-width:580px;table-layout:fixed">
        <tr><td align="center" bgcolor="#fbf1dd" style="border:1px solid #b48a52;border-radius:12px;background-color:#fbf1dd;${paper}${font}color:#18351d;text-align:center">
          <table ${table} width="90%" align="center">
            ${header(base)}
            <tr><td align="center" style="padding:24px 0 0;border-top:1px solid #614825;${font}color:#18351d">
              <h1 class="heading" style="margin:0 0 12px;font-weight:bold;font-size:26px;line-height:32px;color:#102d16;text-wrap:balance">${message.heading}</h1>
              <p class="description" style="max-width:360px;margin:0 auto;font-size:18px;line-height:24px;text-wrap:balance">${message.description}</p>
            </td></tr>
            <tr><td align="center" style="padding:26px 0 16px">
              <table ${table} width="100%" align="center" style="max-width:450px;table-layout:fixed">
                <tr><td class="code" dir="ltr" align="center" style="font-family:Lora,'Times New Roman',serif;font-variant-numeric:lining-nums tabular-nums;font-size:32px;font-weight:bold;color:#18351d;text-align:center">${otp(simple)}</td></tr>
              </table>
            </td></tr>
            <tr><td align="center" style="${font}font-size:18px;line-height:26px;color:#18351d">${clock}Expires in 5 minutes</td></tr>
            <tr><td class="security" align="center" style="padding:18px 0 0;${font}color:#18351d;font-size:16px;line-height:22px">
              <p style="margin:0 0 4px">Never share this code with anyone.</p>
              <p style="max-width:405px;margin:0 auto;text-wrap:balance">${message.warning}</p>
            </td></tr>
            <tr><td style="padding:8px 0 12px">${notebook(base)}</td></tr>
            <tr><td class="footer" align="center" style="padding:12px 0 22px;border-top:1px solid #614825;${font}font-size:14px;line-height:20px;color:#18351d;text-align:center">© MonerKhata<br>Developed by Rakib Hasan Piyas</td></tr>
          </table>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>
`
}

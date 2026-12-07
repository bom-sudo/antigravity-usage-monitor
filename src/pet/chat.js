// กล่องแชทลอยเหนือมาสคอต: พิมพ์คุยกับคู่หูได้โดยตรงบนเดสก์ท็อป
const $ = id => document.getElementById(id);
const command = (name, data) => hunter.command(name, data);
let busy = false;

function reportSize() {
  command('size', Math.ceil(document.body.scrollHeight) + 2);
}
function add(text, kind) {
  const item = document.createElement('div');
  item.className = 'msg ' + kind;
  item.textContent = text;
  $('log').append(item);
  while ($('log').childElementCount > 12) $('log').firstElementChild.remove();
  $('log').scrollTop = $('log').scrollHeight;
  reportSize();
  return item;
}
function applyInfo(info) {
  if (!info) return;
  $('name').textContent = info.name;
  if (info.font) document.body.style.fontFamily = info.font;
  $('input').placeholder = 'พิมพ์คุยกับ' + info.name + '…';
}
hunter.chatOpen(info => {
  applyInfo(info);
  if (!$('log').childElementCount) add('เรียก' + info.name + 'มีอะไรให้ช่วยไหม?', 'pet');
  reportSize();
  $('input').focus();
});
$('form').addEventListener('submit', async event => {
  event.preventDefault();
  const text = $('input').value.trim();
  if (!text || busy) return;
  busy = true;
  $('send').disabled = true;
  $('input').value = '';
  add(text, 'user');
  const typing = add('', 'pet typing');
  try {
    const result = await command('send', text);
    typing.remove();
    if (result?.ok) {
      add(result.reply, 'pet');
      if (result.warning) add('ตอบจากข้อมูลในเครื่อง (ยังเชื่อมต่อ AI ไม่ได้: ' + result.warning + ')', 'note');
    } else {
      add('ตอบไม่ได้: ' + (result?.error || 'ไม่ทราบสาเหตุ'), 'note');
      $('input').value = text;
    }
  } catch (error) {
    typing.remove();
    add('ตอบไม่ได้: ' + String(error.message || error).replace(/^Error invoking remote method .*?: Error: /, ''), 'note');
    $('input').value = text;
  } finally {
    busy = false;
    $('send').disabled = false;
    reportSize();
    $('input').focus();
  }
});
$('close').addEventListener('click', () => command('close'));
$('clear').addEventListener('click', () => {
  $('log').replaceChildren();
  command('clear');
  reportSize();
  $('input').focus();
});
addEventListener('keydown', event => { if (event.key === 'Escape') command('close'); });
command('info').then(applyInfo).then(reportSize);

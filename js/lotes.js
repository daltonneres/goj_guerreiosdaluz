// Lotes, valores e Pix. As mesmas vagas, valores e datas estão em firebase/firestore.rules: mude nos dois.
window.Lotes = (function () {
  const VAGAS = 100; // do 1º lote
  const NO_DIA = 65; // em dinheiro, no retiro
  const FIM_LOTE_2 = Date.parse('2027-02-03T00:00:00-03:00'); // vale até 02/02: vira à meia-noite
  const FIM_LOTE_3 = Date.parse('2027-02-06T00:00:00-03:00'); // vale até 05/02
  const LOTES = { 1: { numero: 1, valor: 50 }, 2: { numero: 2, valor: 60, ate: '02/02' }, 3: { numero: 3, valor: 65, ate: '05/02' } };

  // O lote de quem se inscreve agora com Pix, ou null se só dá para pagar no dia.
  function atual(usadas) {
    const agora = Date.now();
    if (agora < FIM_LOTE_2) return LOTES[usadas < VAGAS ? 1 : 2];
    return agora < FIM_LOTE_3 ? LOTES[3] : null;
  }

  const reais = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  // Código "Pix copia e cola", no padrão do Banco Central
  function pix(valor) {
    const { chave, nome, cidade } = window.CONFIG.pix || {};
    if (!chave) return '';
    const limpo = (t, max) => t.normalize('NFD').replace(/[^A-Za-z0-9 ]/g, '').toUpperCase().slice(0, max).trim();
    const campo = (id, v) => id + String(v.length).padStart(2, '0') + v;
    const texto = campo('00', '01') + campo('26', campo('00', 'br.gov.bcb.pix') + campo('01', chave))
      + campo('52', '0000') + campo('53', '986') + campo('54', valor.toFixed(2)) + campo('58', 'BR')
      + campo('59', limpo(nome, 25)) + campo('60', limpo(cidade, 15)) + campo('62', campo('05', '***')) + '6304';
    let crc = 0xffff;
    for (const letra of texto) {
      crc ^= letra.charCodeAt(0) << 8;
      for (let i = 0; i < 8; i++) crc = ((crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1)) & 0xffff;
    }
    return texto + crc.toString(16).toUpperCase().padStart(4, '0');
  }

  return { VAGAS, NO_DIA, atual, reais, pix };
})();

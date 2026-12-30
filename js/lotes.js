// Lotes e valores. As mesmas vagas, valores e datas estão em firebase/firestore.rules: mude nos dois.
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

  return { VAGAS, NO_DIA, atual, reais };
})();

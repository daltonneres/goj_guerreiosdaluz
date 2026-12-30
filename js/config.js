// Dados do Firebase (o passo a passo está em firebase/firestore.rules).
// Copie os valores do firebaseConfig, em Configurações do projeto > Seus apps.
// Podem ficar públicos no GitHub. A senha do painel NÃO entra aqui.
// Enquanto estiver vazio, o formulário avisa que as inscrições ainda não abriram.
window.CONFIG = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  appId: '',

  // Pix que recebe as inscrições. Confira com um pagamento de teste antes de divulgar.
  pix: {
    chave: '', // e-mail, CPF/CNPJ só com números, telefone como +5546999990000 ou chave aleatória
    nome: '', // nome de quem recebe, como aparece no banco
    cidade: 'DOIS VIZINHOS',
  },
};

import { Link } from 'react-router';
import { Icone } from '../componentes/Icone';
import type { NomeIcone } from '../componentes/icones';
import { caminhoSite, URL_APK, urlEnterprise } from './enderecos';

const PASSOS = [
  {
    titulo: 'Agende pelo app',
    texto: 'O tutor encontra a clínica ou o pet shop, vê os horários livres e pede o agendamento.',
    icone: 'calendar-month-outline',
  },
  {
    titulo: 'Receba o lembrete',
    texto: 'Um dia antes e duas horas antes, com “confirmar presença” num toque. A clínica vê quem confirmou.',
    icone: 'bell-outline',
  },
  {
    titulo: 'Atendimento registrado',
    texto: 'A clínica registra a vacina, o exame ou a receita no próprio atendimento.',
    icone: 'stethoscope',
  },
  {
    titulo: 'A carteira se atualiza',
    texto: 'A vacina chega ao app com o selo da clínica e o lembrete da próxima dose já marcado.',
    icone: 'check-circle-outline',
  },
] satisfies { titulo: string; texto: string; icone: NomeIcone }[];

const PARA_TUTORES = [
  ['Carteira de vacinação', 'Com o selo da clínica que aplicou e o lembrete da próxima dose.'],
  ['Remédios na hora certa', 'Lembrete de cada dose do tratamento, para toda a família.'],
  ['Saúde num lugar só', 'Exames, alergias, documentos, alimentação, despesas e a linha do tempo do pet.'],
  ['Agenda com as clínicas', 'Pedidos de agendamento, confirmação de presença e pagamento pelo app.'],
  ['Você decide quem vê', 'Compartilhe só o que quiser, com quem quiser, e desfaça quando quiser.'],
  ['Para a família toda', 'Mais de um responsável por pet, cada um com o próprio acesso.'],
  ['Se ele se perder', 'Um toque gera o cartaz com foto e QR Code; quem achar fala com você sem ver o seu telefone.'],
];

const PERGUNTAS = [
  ['O app é pago?', 'Não. O app do tutor é gratuito. A Pantera, assistente virtual, é opcional, no plano PANTERA. Quem paga pelo sistema é a empresa que usa o Jaguara Enterprise.'],
  [
    'A clínica vê todos os dados do meu pet?',
    'Só o que você compartilhar, e só enquanto você quiser. Vacinas, exames e alergias ficam fechados até você liberar.',
  ],
  ['Tem para iPhone?', 'Ainda não na App Store. No iPhone, use o Jaguara pelo navegador e adicione à tela de início.'],
  [
    'Meus dados estão seguros?',
    'Dados sensíveis, como o CPF, ficam cifrados. Tudo segue a LGPD, com consentimento registrado e auditoria.',
  ],
];

/** Homepage (jaguarapet.com.br): dois caminhos iguais no topo, tutor e empresa. */
export function Inicio() {
  return (
    <>
      <section className="site-heroi">
        <div className="site-heroi__conteudo">
          <p className="site-sobretitulo">Para tutores e para quem cuida de pets</p>
          <h1>A vida do seu pet num lugar só, levada a qualquer clínica.</h1>
          <p className="site-heroi__texto">
            O Jaguara liga o tutor à clínica, ao pet shop, ao hotel e à creche: agendamento, lembrete, atendimento e
            carteira de saúde, tudo conversando.
          </p>
          <div className="site-caminhos">
            <article className="site-caminho">
              <span className="site-caminho__icone" aria-hidden="true">
                <Icone nome="dog" />
              </span>
              <h2>Para tutores</h2>
              <p>Vacinas, remédios, consultas e lembretes do seu pet, de graça.</p>
              <div className="site-caminho__acoes">
                {URL_APK ? (
                  <a className="site-botao" href={URL_APK}>
                    Baixar para Android
                  </a>
                ) : (
                  <span className="site-botao site-botao--desativado" aria-disabled="true">
                    Android em breve
                  </span>
                )}
                <a className="site-botao site-botao--contorno" href={`${urlEnterprise()}/demonstracao?como=tutor`}>
                  Ver a demonstração
                </a>
              </div>
            </article>
            <article className="site-caminho site-caminho--empresa">
              <span className="site-caminho__icone" aria-hidden="true">
                <Icone nome="storefront-outline" />
              </span>
              <h2>Para empresas</h2>
              <p>Agenda, estadias, produtos, clientes e pagamentos para clínicas, pet shops, hotéis e creches.</p>
              <div className="site-caminho__acoes">
                <Link className="site-botao" to={caminhoSite('/empresas')}>
                  Conhecer o Enterprise
                </Link>
                <a className="site-botao site-botao--contorno" href={`${urlEnterprise()}/demonstracao`}>
                  Ver a demonstração
                </a>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="site-secao" aria-labelledby="como-funciona">
        <div className="site-secao__conteudo">
          <p className="site-sobretitulo">Como funciona</p>
          <h2 id="como-funciona">Do agendamento à carteira, sem digitar duas vezes</h2>
          <ol className="site-passos">
            {PASSOS.map((p, i) => (
              <li key={p.titulo} className="site-passo">
                <span className="site-passo__numero">{i + 1}</span>
                <span className="site-passo__icone" aria-hidden="true">
                  <Icone nome={p.icone} />
                </span>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="site-secao site-secao--suave" id="tutores" aria-labelledby="titulo-tutores">
        <div className="site-secao__conteudo">
          <p className="site-sobretitulo">Para tutores</p>
          <h2 id="titulo-tutores">Tudo o que o seu pet precisa, sem papel e sem esquecer</h2>
          <div className="site-grade">
            {PARA_TUTORES.map(([titulo, texto]) => (
              <article key={titulo} className="site-cartao">
                <h3>{titulo}</h3>
                <p>{texto}</p>
              </article>
            ))}
            <article className="site-cartao site-cartao--baixar">
              <h3>Baixe o app, é de graça</h3>
              <p>Android pelo link direto; no iPhone, use no navegador e adicione à tela de início.</p>
              <div className="site-cartao__acoes">
                {URL_APK && (
                  <a className="site-botao" href={URL_APK}>
                    Baixar para Android
                  </a>
                )}
                <a className="site-botao site-botao--contorno" href={`${urlEnterprise()}/demonstracao?como=tutor`}>
                  Ver a demonstração no navegador
                </a>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="site-secao site-faixa" aria-labelledby="titulo-empresas">
        <div className="site-secao__conteudo site-faixa__conteudo">
          <div>
            <p className="site-sobretitulo">Para clínicas, pet shops, hotéis e creches</p>
            <h2 id="titulo-empresas">A agenda que enche sozinha e o cliente que não falta</h2>
            <p>
              Lembrete com confirmação, pedidos pelo app, atendimento que vira carteira de vacinação e a
              lista de quem avisar sobre vacina vencendo.
            </p>
          </div>
          <div className="site-faixa__acoes">
            <a className="site-botao site-botao--claro" href={`${urlEnterprise()}/demonstracao`}>
              Experimentar a demonstração
            </a>
            <Link className="site-botao site-botao--contorno-claro" to={caminhoSite('/empresas')}>
              Ver planos
            </Link>
          </div>
        </div>
      </section>

      <section className="site-secao" aria-labelledby="titulo-seguranca">
        <div className="site-secao__conteudo site-duas-colunas">
          <div>
            <p className="site-sobretitulo">Segurança e privacidade</p>
            <h2 id="titulo-seguranca">Os dados são do tutor</h2>
            <p>
              O tutor escolhe o que cada clínica vê e pode desfazer o compartilhamento a qualquer momento.
              CPF cifrado, senhas protegidas com Argon2, consentimento registrado e auditoria de tudo o que
              muda. Tudo de acordo com a LGPD.
            </p>
          </div>
          <dl className="site-perguntas">
            {PERGUNTAS.map(([pergunta, resposta]) => (
              <div key={pergunta}>
                <dt>{pergunta}</dt>
                <dd>{resposta}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}

import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { caminhoSite, URL_APK, urlDemonstracao, urlEnterprise, urlTutor } from './enderecos';
import { precoDoSite, precoPorUsuario, usePrecosAtuais } from './planos';
import './inicio.css';

const PETS = [
  ['bento', 'Messi', 'Lulu da Pomerânia', 'um lulu da pomerânia preto, sorrindo'],
  ['luna-oculos', 'Afrodite', 'Persa, de óculos', 'uma gata persa cinza de pelo longo, de óculos redondos'],
  ['nina', 'Pandora', 'Pit Bull', 'uma cachorra caramelo e branca, de língua de fora'],
  ['kiwi', 'Doce', 'Calopsita', 'uma calopsita na gaiola'],
  ['dona-lenta', 'Jabuti', 'Jabuti-piranga', 'um jabuti na terra'],
  ['simba-no-pc', 'Mimi', 'Gata, home office', 'uma gata rajada deitada ao lado do mouse'],
  ['thor', 'Julieta', 'Sem raça definida', 'uma cachorra preta de peito branco'],
  ['mel', 'Lili', 'Yorkshire', 'uma yorkshire dourada deitada'],
  ['bolota', 'Bolota', 'Axolote', 'um axolote no aquário'],
  ['fred', 'Lilica', 'Dachshund', 'uma dachshund preta e marrom'],
  ['pipoca', 'Jorginho', 'Sem raça definida', 'um cachorro caramelo de camiseta branca'],
  ['pipoca-irmaos', 'Jorginho e irmãos', 'Filhotes', 'três filhotes no colo'],
] as const;

const TELAS = [
  ['agenda', '/agenda', 'Agenda da semana por profissional e por sala', 'Agenda da semana com os atendimentos por dia'],
  ['pedidos', '/solicitacoes', 'Pedidos que os tutores fizeram pelo app, para aceitar ou sugerir outro horário', 'Pedidos de agendamento esperando resposta'],
  ['pets', '/pets', 'Os pets dos clientes, com o que cada tutor compartilhou', 'Lista de pets com espécie, raça e tutor'],
  ['conversas', '/chat', 'Conversa com o tutor sem sair do sistema', 'Conversa entre a empresa e uma tutora'],
  ['pagamentos', '/pagamentos', 'Pagamentos por Pix, cartão e no local, num lugar só', 'Lista de pagamentos recebidos'],
  ['indicadores', '/indicadores', 'Indicadores do mês: atendimentos, faturamento e serviços mais pedidos', 'Painel de indicadores com gráficos'],
  ['catalogo', '/catalogo', 'Catálogo de serviços, produtos, salas e planos mensais', 'Catálogo de serviços com preço e duração'],
] as const;

const PASSOS = [
  ['Agende pelo app', 'O tutor encontra a clínica ou o pet shop, vê os horários livres e pede o agendamento.'],
  ['Receba o lembrete', 'Um dia antes e duas horas antes, com “confirmar presença” num toque.'],
  ['Atendimento registrado', 'A empresa registra a vacina, o exame ou a receita no próprio atendimento.'],
  ['A carteira se atualiza', 'A vacina chega ao app com o selo da clínica e o lembrete da próxima dose já marcado.'],
];

const PARA_TUTORES = [
  ['Carteira de vacinação', 'Com o selo da clínica que aplicou e o lembrete da próxima dose.'],
  ['Remédios na hora certa', 'Lembrete de cada dose do tratamento, para toda a família.'],
  ['Agenda com as empresas', 'Pedido de horário, confirmação de presença e pagamento pelo app.'],
  ['Você decide quem vê', 'Compartilhe só o que quiser e desfaça quando quiser.'],
  ['Se ele se perder', 'Cartaz com foto e QR Code num toque; quem achar fala com você sem ver o seu telefone.'],
];

const PARA_EMPRESAS = [
  ['Pedidos pelo app', 'O tutor vê os horários livres e pede; você aceita ou sugere outro em um toque.'],
  ['Lembrete com confirmação', 'Um dia antes e duas horas antes, e você vê quem confirmou.'],
  ['Atendimento que vira carteira', 'Vacina, exame e receita registrados no atendimento chegam ao app do tutor.'],
  ['Hospedagem e creche', 'Diárias, turmas, check-in e check-out, com o tutor acompanhando.'],
  ['Pagamento por Pix e cartão', 'Pelo Mercado Pago, direto na sua conta.'],
  ['Página da sua empresa', 'Um endereço jaguarapet.com.br/e/sua-empresa para a bio do Instagram, com serviços, produtos e avaliações.'],
];

const VANTAGENS = [
  ['Não precisa instalar nada', 'Abre no navegador do computador da recepção ou no tablet.'],
  ['O tutor é lembrado sozinho', 'O app avisa um dia antes e duas horas antes, com confirmar presença; você vê quem confirmou.'],
  ['Cada um com o seu acesso', 'Recepção, veterinário e banho e tosa veem só o que precisam.'],
];

const PERGUNTAS = [
  ['O app é pago?', 'Não. O app do tutor é gratuito. A Pantera, assistente virtual, é opcional. Quem paga pelo sistema é a empresa que usa o Jaguara Enterprise.'],
  ['A empresa vê todos os dados do meu pet?', 'Só o que você compartilhar, e só enquanto você quiser. Vacinas, exames e alergias ficam fechados até você liberar.'],
  ['Tem para iPhone?', 'Ainda não na App Store. No iPhone, use o Jaguara pelo navegador e adicione à tela de início.'],
  ['Preciso instalar alguma coisa na empresa?', 'Não. O Enterprise roda no navegador, no computador da recepção ou no tablet.'],
  [
    'Meus clientes precisam ter o app?',
    'Não. A empresa pode atender clientes sem conta; quem tem o app ganha lembretes, carteira e agendamento online.',
  ],
  ['Posso testar antes de assinar?', 'Sim. A demonstração cria uma clínica, pet shop, hotel, creche ou casa de cuidado de exemplo só para você, sem cadastro. Depois do cadastro, são 14 dias grátis.'],
];

/**
 * Depoimentos reais (com a autorização de cada pessoa), por exemplo das respostas do formulário
 * "Dar minha opinião" da demonstração. A seção só aparece quando houver algum.
 */
/**
 * Depoimentos do formulário de opinião dos tutores (30/11/2026). Todos autorizaram citar o
 * comentário com o nome. O primeiro fica em destaque.
 */
const DEPOIMENTOS: { frase: string; nome: string; detalhe: string; foto?: string; destaque?: boolean }[] = [
  {
    frase:
      'A facilidade de ter todas as informações e até fotos em um lugar só, acompanhar a rotina, que o veterinário sempre pergunta e a gente não lembra mais. E a estética é incrível.',
    nome: 'Aisla Munakata',
    detalhe: 'Tutora de 12 pets · nota 10 para recomendar',
    destaque: true,
  },
  {
    frase:
      'O que mais gostei foi poder organizar a rotina do meu cachorro de um jeito fácil e prático. E ainda tem a Pantera, a assistente virtual, que ajuda bastante na hora de tirar dúvidas sobre os cuidados com ele.',
    nome: 'Sophia',
    detalhe: 'Tutora do Bob',
  },
  {
    frase: 'A parte de hospedagem e creche, porque é sempre muito difícil encontrar isso quando a gente viaja.',
    nome: 'Barreto',
    detalhe: 'Tutor do Paçoca Antônio',
  },
  {
    frase: 'A facilidade e a praticidade para resolver assuntos importantes para a minha cachorra.',
    nome: 'Gustavo',
    detalhe: 'Tutor da July',
  },
];

/** Leva à seção "Baixe o app", com os botões do Android e do iPhone (com a rolagem suave do site). */
function BotaoApp({ children, classe }: { children: ReactNode; classe: string }) {
  return (
    <Link className={classe} to={`${caminhoSite('/')}#baixar`}>
      {children}
    </Link>
  );
}

/** QR Code de um endereço, para abrir no celular quem está no computador. */
function QrDoCelular({ endereco, rotulo }: { endereco: string; rotulo: string }) {
  const [imagem, setImagem] = useState<string | null>(null);
  useEffect(() => {
    let ativo = true;
    QRCode.toDataURL(endereco, { margin: 1, width: 240 })
      .then((url) => {
        if (ativo) setImagem(url);
      })
      .catch(() => null);
    return () => {
      ativo = false;
    };
  }, [endereco]);
  if (!imagem) return null;
  return (
    <figure className="ini-baixar__qr">
      <img src={imagem} width={120} height={120} alt={`QR Code: ${rotulo}`} />
      <figcaption>No computador? Aponte a câmera do celular.</figcaption>
    </figure>
  );
}

/** Telas do Enterprise passando sozinhas a cada 5 s, com bolinhas e setas; para com o mouse ou o foco. */
function TelasDoEnterprise() {
  const [atual, setAtual] = useState(0);
  const [parado, setParado] = useState(false);
  const semMovimento = useRef(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (parado || semMovimento.current) return;
    const timer = window.setInterval(() => setAtual((a) => (a + 1) % TELAS.length), 5000);
    return () => window.clearInterval(timer);
  }, [parado, atual]);
  const ir = (i: number) => setAtual((i + TELAS.length) % TELAS.length);
  const [, rota, legenda] = TELAS[atual];
  return (
    <div
      className="ini-telas"
      role="region"
      aria-roledescription="carrossel"
      aria-label="Telas do Jaguara Enterprise"
      onMouseEnter={() => setParado(true)}
      onMouseLeave={() => setParado(false)}
      onFocus={() => setParado(true)}
      onBlur={() => setParado(false)}
    >
      <div className="ini-telas__controles">
        <button type="button" className="ini-telas__seta" aria-label="Tela anterior" onClick={() => ir(atual - 1)}>
          ‹
        </button>
        <div className="ini-telas__bolinhas" role="group" aria-label="Escolher a tela">
          {TELAS.map(([nome, , leg], i) => (
            <button key={nome} type="button" aria-label={leg} aria-current={i === atual} onClick={() => ir(i)} />
          ))}
        </div>
        <button type="button" className="ini-telas__seta" aria-label="Próxima tela" onClick={() => ir(atual + 1)}>
          ›
        </button>
      </div>
      <div className="ini-navegador">
        <div className="ini-navegador__barra" aria-hidden="true">
          <i />
          <i />
          <i />
          <span>app.jaguarapet.com.br{rota}</span>
        </div>
        <div className="ini-telas__palco">
          {TELAS.map(([nome, , , alt], i) => (
            <img
              key={nome}
              src={`/site/enterprise-${nome}.webp`}
              width={1440}
              height={900}
              alt={alt}
              loading={i === 0 ? undefined : 'lazy'}
              className={i === atual ? 'atual' : undefined}
              aria-hidden={i !== atual}
            />
          ))}
        </div>
      </div>
      <p className="ini-telas__legenda" aria-live="polite">
        {legenda}
      </p>
    </div>
  );
}

function CartaoPet({ pet, copia }: { pet: (typeof PETS)[number]; copia?: boolean }) {
  const [arquivo, nome, raca, descricao] = pet;
  return (
    <figure className="ini-pet ini-cartao">
      <img src={`/site/pet-${arquivo}.webp`} width={400} height={400} loading="lazy" alt={copia ? '' : `${nome}, ${descricao}`} />
      <figcaption>
        <b>{nome}</b>
        {raca}
      </figcaption>
    </figure>
  );
}

/** Homepage (jaguarapet.com.br): telas reais, pets, o que faz para cada lado, planos e dúvidas. */
export function Inicio() {
  const { planos, pantera } = usePrecosAtuais();
  return (
    <div className="ini">
      <section className="ini-heroi ini-sobre-estampa" aria-labelledby="titulo-heroi">
        <div className="ini-miolo">
          <div className="ini-heroi__texto">
            <h1 id="titulo-heroi">
              A vida do seu pet em <em>um lugar só.</em>
            </h1>
            <p>O tutor agenda pelo app, a empresa atende no Enterprise e a vacina aparece na carteira do pet. Sem papel e sem digitar duas vezes.</p>
            <div className="ini-acoes">
              <BotaoApp classe="ini-botao ini-botao--ouro">Baixar o app grátis</BotaoApp>
              <a className="ini-botao ini-botao--contorno" href={urlDemonstracao()}>
                Sou empresa: ver a demonstração
              </a>
            </div>
            <div className="ini-heroi__prova">
              <span>App do tutor gratuito</span>
              <span>Demonstração sem cadastro</span>
              <span>De acordo com a LGPD</span>
            </div>
          </div>
          <div className="ini-heroi__telas">
            <div className="ini-navegador">
              <div className="ini-navegador__barra" aria-hidden="true">
                <i />
                <i />
                <i />
                <span>app.jaguarapet.com.br</span>
              </div>
              <img
                src="/site/enterprise-hoje.webp"
                width={1440}
                height={900}
                alt="Tela Hoje do Jaguara Enterprise: agenda do dia, pedidos esperando resposta, valores a receber e recebidos na semana."
              />
            </div>
            <div className="ini-celular">
              <span className="ini-celular__status" aria-hidden="true">
                <span>9:41</span>
              </span>
              <img src="/site/app-inicio.webp" width={600} height={1298} alt="Início do app do tutor: pagamentos pendentes, aniversário da Bolota, rotina do dia e a barra de navegação." />
            </div>
          </div>
        </div>
      </section>

      <section className="ini-pets ini-sobre-estampa" aria-labelledby="titulo-pets">
        <div className="ini-miolo ini-pets__cabeca">
          <h2 id="titulo-pets">Cachorro, gato, calopsita, jabuti e até axolote</h2>
          <p>Cada um com a própria carteira de saúde, rotina e lembretes, e a família toda cuidando junto.</p>
        </div>
        <div className="ini-carrossel" role="region" aria-label="Pets que usam o Jaguara">
          <div className="ini-carrossel__trilho">
            {PETS.map((p) => (
              <CartaoPet key={p[0]} pet={p} />
            ))}
            <div className="ini-carrossel__copia" aria-hidden="true">
              {PETS.map((p) => (
                <CartaoPet key={p[0]} pet={p} copia />
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="ini-mata ini-caminhos" id="tutores" aria-labelledby="titulo-caminhos">
        <div className="ini-miolo">
          <h2 id="titulo-caminhos">O que o Jaguara faz por você</h2>
          <div className="ini-caminhos__grade">
            <article className="ini-caminho">
              <h3>Para tutores</h3>
              <p>Vacinas, remédios, consultas e lembretes do seu pet, de graça.</p>
              <ul>
                {PARA_TUTORES.map(([t, d]) => (
                  <li key={t}>
                    <b>{t}</b>
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
              <div className="ini-acoes">
                <BotaoApp classe="ini-botao ini-botao--ouro">Baixar o app</BotaoApp>
                <a className="ini-botao ini-botao--contorno" href={`${urlDemonstracao()}?como=tutor`}>
                  Ver como tutor
                </a>
              </div>
            </article>
            <article className="ini-caminho" id="para-empresas">
              <h3>Para clínicas, pet shops, hotéis e creches</h3>
              <p>A agenda que enche sozinha e o cliente que não falta.</p>
              <ul>
                {PARA_EMPRESAS.map(([t, d]) => (
                  <li key={t}>
                    <b>{t}</b>
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
              <div className="ini-acoes">
                <a className="ini-botao ini-botao--ouro" href={urlDemonstracao()}>
                  Experimentar a demonstração
                </a>
                <Link className="ini-botao ini-botao--contorno" to={`${caminhoSite('/')}#planos`}>
                  Ver os planos
                </Link>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="ini-baixar ini-sobre-estampa" id="baixar" aria-labelledby="titulo-baixar">
        <div className="ini-miolo">
          <div className="ini-baixar__cabeca">
            <h2 id="titulo-baixar">Baixe o app do tutor</h2>
            <p>Grátis, para Android e iPhone. Ainda não está nas lojas: veja como funciona em cada um.</p>
          </div>
          <div className="ini-baixar__grade">
            <article className="ini-baixar__opcao ini-cartao">
              <h3>Android</h3>
              <p>
                O Jaguara ainda não está na Play Store: o app vem direto do nosso site, num arquivo APK. Ao abrir o arquivo, o Android
                pergunta se pode instalar apps desta origem; é só permitir uma vez.
              </p>
              {URL_APK ? (
                <a className="ini-botao ini-botao--ouro" href={URL_APK}>
                  Baixar para Android
                </a>
              ) : (
                <span className="ini-botao ini-botao--desativado" aria-disabled="true">
                  Android em breve
                </span>
              )}
              {URL_APK && <QrDoCelular endereco={URL_APK} rotulo="baixar o app para Android" />}
            </article>
            <article className="ini-baixar__opcao ini-cartao">
              <h3>iPhone</h3>
              <p>
                No iPhone, o Jaguara é instalado pelo Safari e fica na tela de início, com ícone próprio e em tela cheia, sem passar pela
                App Store. O botão abre o app e mostra os toques que a Apple pede para instalar.
              </p>
              <a className="ini-botao ini-botao--ouro" href={`${urlTutor()}/?instalar=1`}>
                Instalar no iPhone
              </a>
              <QrDoCelular endereco={`${urlTutor()}/?instalar=1`} rotulo="instalar o app no iPhone" />
            </article>
          </div>
          <p className="ini-baixar__nota">
            Prefere não instalar? Use pelo navegador em <a href={urlTutor()}>{urlTutor().replace(/^https?:[/][/]/, '')}</a>.
          </p>
        </div>
      </section>

      <section className="ini-passos ini-sobre-estampa" aria-labelledby="como-funciona">
        <div className="ini-miolo">
          <h2 id="como-funciona">Do agendamento à carteira, sem digitar duas vezes</h2>
          <ol>
            {PASSOS.map(([t, d]) => (
              <li key={t} className="ini-cartao">
                <h3>{t}</h3>
                <p>{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="ini-vitrine ini-sobre-estampa" aria-labelledby="titulo-vitrine">
        <div className="ini-miolo">
          <div className="ini-vitrine__texto">
            <p className="ini-rotulo">Jaguara Enterprise</p>
            <h2 id="titulo-vitrine">A semana da empresa numa tela só</h2>
            <p>Agenda por profissional e por sala, pedidos esperando resposta, quem confirmou presença e o que falta receber.</p>
            <ul className="ini-vantagens ini-cartao">
              {VANTAGENS.map(([t, d]) => (
                <li key={t}>
                  <b>{t}</b>
                  <span>{d}</span>
                </li>
              ))}
            </ul>
            <a className="ini-botao ini-botao--ouro" href={urlDemonstracao()}>
              Ver a demonstração
            </a>
          </div>
          <TelasDoEnterprise />
        </div>
      </section>

      <section className="ini-mata ini-planos" id="planos" aria-labelledby="titulo-planos">
        <div className="ini-miolo">
          <div className="ini-planos__cabeca">
            <h2 id="titulo-planos">Grátis para o tutor. Para a empresa, pelo tamanho da equipe.</h2>
            <p>
              Todos os planos da empresa têm todos os recursos e o app gratuito para os seus clientes. O que muda é quantas pessoas da
              equipe entram no sistema.
            </p>
          </div>
          <div className="ini-planos__grade">
            <p className="ini-planos__grupo ini-planos__grupo--tutor">
              App do tutor <small>para a família</small>
            </p>
            <article className="ini-plano ini-plano--tutor">
              <h3>Tutor</h3>
              <p className="ini-plano__preco">Grátis</p>
              <div className="ini-plano__limite">
                <b>App completo</b>
                <span>Pantera, a assistente virtual, por R$ {precoDoSite(pantera)}/mês (opcional)</span>
              </div>
              <p className="ini-plano__para">Para a família cuidar do pet junto.</p>
              <ul>
                <li>Carteira, remédios e lembretes</li>
                <li>Agenda com as empresas</li>
                <li>Compartilhamento com quem você quiser</li>
              </ul>
              <BotaoApp classe="ini-botao ini-botao--ouro">Baixar o app</BotaoApp>
            </article>
            <p className="ini-planos__grupo ini-planos__grupo--empresa">
              Jaguara Enterprise <small>para clínicas, pet shops, hotéis e creches</small>
            </p>
            {planos.map((p) => (
              <article key={p.plano} className={`ini-plano${p.destaque ? ' ini-plano--recomendado' : ''}`}>
                {p.destaque && <span className="ini-plano__selo">Mais recomendado</span>}
                <h3>{p.nome}</h3>
                <p className="ini-plano__preco">
                  <sup>R$</sup>
                  {precoDoSite(p.preco)}
                  <small>/mês</small>
                </p>
                <div className="ini-plano__limite">
                  <b>Até {p.limite} usuários</b>
                  <span>cerca de R$ {precoPorUsuario(p.preco, p.limite)} por usuário</span>
                </div>
                <p className="ini-plano__para">{p.para}</p>
                <ul>
                  <li>Todos os recursos</li>
                  <li>Suporte por e-mail</li>
                </ul>
                <a className={`ini-botao ${p.destaque ? 'ini-botao--ouro' : 'ini-botao--contorno'}`} href={`${urlEnterprise()}/cadastro`}>
                  Começar
                </a>
              </article>
            ))}
          </div>
          <p className="ini-planos__nota">14 dias grátis para testar, com os limites do plano Equipe. Acima de 30 usuários, sob consulta.</p>
        </div>
      </section>

      {DEPOIMENTOS.length > 0 && (
        <section className="ini-depoimentos ini-sobre-estampa" aria-labelledby="titulo-depoimentos">
          <div className="ini-miolo">
            <h2 id="titulo-depoimentos">Quem já usa</h2>
            <div className="ini-depoimentos__grade">
              {DEPOIMENTOS.map((d) => (
                <figure key={d.nome} className={`ini-depoimento ini-cartao${d.destaque ? ' ini-depoimento--destaque' : ''}`}>
                  <blockquote>{d.frase}</blockquote>
                  <figcaption>
                    {d.foto ? (
                      <img src={d.foto} alt="" loading="lazy" />
                    ) : (
                      <span className="ini-depoimento__inicial" aria-hidden="true">
                        {d.nome[0]}
                      </span>
                    )}
                    <span>
                      <b>{d.nome}</b>
                      {d.detalhe}
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="ini-duvidas ini-sobre-estampa" id="duvidas" aria-labelledby="titulo-duvidas">
        <div className="ini-miolo">
          <div className="ini-duvidas__texto">
            <h2 id="titulo-duvidas">Os dados são do tutor</h2>
            <p>
              O tutor escolhe o que cada empresa vê e pode desfazer o compartilhamento a qualquer momento. CPF cifrado, senhas protegidas
              com Argon2, consentimento registrado e auditoria de tudo o que muda. Tudo de acordo com a LGPD.
            </p>
          </div>
          <div className="ini-perguntas">
            {PERGUNTAS.map(([p, r]) => (
              <details key={p} className="ini-cartao">
                <summary>{p}</summary>
                <p>{r}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="ini-mata ini-final" aria-labelledby="titulo-final">
        <div className="ini-miolo">
          <h2 id="titulo-final">Comece hoje: o tutor baixa o app, a empresa testa a demonstração.</h2>
          <div className="ini-acoes">
            <BotaoApp classe="ini-botao ini-botao--ouro">Baixar o app grátis</BotaoApp>
            <a className="ini-botao ini-botao--contorno" href={urlDemonstracao()}>
              Ver a demonstração
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

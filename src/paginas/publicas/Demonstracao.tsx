import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ErroApi, sessao } from '../../api/sessao';
import { Alerta, Botao, Icone } from '../../componentes';
import type { NomeIcone } from '../../componentes';
import './demonstracao.css';

/** Os cinco tipos de estabelecimento, cada um com uma base de exemplo própria. */
const TIPOS: { valor: string; nome: string; icone: NomeIcone; detalhe: string; o: string }[] = [
  { valor: 'CLINICA_VETERINARIA', nome: 'Clínica veterinária', icone: 'stethoscope', detalhe: 'Consultas, vacinas e exames', o: 'uma clínica' },
  { valor: 'PET_SHOP', nome: 'Pet shop', icone: 'cart-outline', detalhe: 'Banho e tosa, produtos e entrega', o: 'um pet shop' },
  { valor: 'HOTEL_PET', nome: 'Hotel', icone: 'bed', detalhe: 'Hospedagem, vagas e diário', o: 'um hotel' },
  { valor: 'CRECHE', nome: 'Creche', icone: 'dog', detalhe: 'Diárias, pacotes e turmas', o: 'uma creche' },
  { valor: 'CASA_DE_CUIDADO', nome: 'Casa de cuidado', icone: 'home-heart', detalhe: 'Rotina, remédios e visitas', o: 'uma casa de cuidado' },
];

/**
 * Entrada da demonstração: cria uma clínica só para quem visita, com uma semana de agenda,
 * clientes, vacinas e cobranças, e entra nela. Nada é enviado a clientes de verdade.
 */
export function Demonstracao() {
  const navegar = useNavigate();
  // ?como=tutor (botão do site): cria a mesma demonstração e já abre o app do tutor no navegador.
  const [parametros] = useSearchParams();
  const comoTutor = parametros.get('como') === 'tutor';
  const [criando, setCriando] = useState(false);
  const [tipo, setTipo] = useState(() => TIPOS.find((t) => t.valor === parametros.get('tipo'))?.valor ?? 'CLINICA_VETERINARIA');
  const escolhido = TIPOS.find((t) => t.valor === tipo)!;
  const [erro, setErro] = useState<string | null>(null);

  async function comecar() {
    setErro(null);
    setCriando(true);
    try {
      await sessao.entrarNaDemonstracao(comoTutor ? 'CLINICA_VETERINARIA' : tipo, comoTutor);
      const demonstracao = sessao.demonstracao;
      if (comoTutor && demonstracao?.urlTutor) {
        window.location.assign(
          `${demonstracao.urlTutor.replace(/\/$/, '')}/demonstracao?codigo=${encodeURIComponent(demonstracao.codigoTutor)}`,
        );
        return;
      }
      void navegar('/', { replace: true });
    } catch (falha) {
      setErro(
        falha instanceof ErroApi && falha.problema.status === 429
          ? 'Você já criou várias demonstrações nesta última hora. Tente de novo mais tarde.'
          : falha instanceof ErroApi && falha.problema.status === 404
            ? 'A demonstração não está disponível neste endereço.'
            : 'Não foi possível criar a demonstração agora. Tente de novo em instantes.',
      );
      setCriando(false);
    }
  }

  return (
    <main className="demonstracao">
      <section className="demonstracao__cartao">
        <p className="demonstracao__marca">{comoTutor ? 'Jaguara para tutores' : 'Jaguara Enterprise'}</p>
        <h1>{comoTutor ? 'Experimente o app do tutor com pets de exemplo' : 'Experimente o Jaguara com um negócio de exemplo'}</h1>
        <p>
          {comoTutor
            ? 'Criamos agora uma tutora de exemplo só para você, com pets, carteira de vacinas, rotina e contas, cliente de uma clínica, um pet shop, um hotel, uma creche e uma casa de cuidado.'
            : `Escolha o tipo de estabelecimento: criamos agora ${escolhido.o} só para você, já com uma semana de agenda, clientes, pets e contas.`}{' '}
          Mexa à vontade: nada é enviado a ninguém, e some sozinho em dois dias.
        </p>
        {/* O tutor não escolhe estabelecimento: a tutora de exemplo é cliente de um de cada tipo. */}
        {!comoTutor && (
          <fieldset className="demonstracao__tipos">
            <legend>Tipo de estabelecimento</legend>
            {TIPOS.map((t) => (
              <label key={t.valor} className="demonstracao__tipo" data-marcado={tipo === t.valor}>
                <input type="radio" name="tipo" value={t.valor} checked={tipo === t.valor} onChange={() => setTipo(t.valor)} />
                <Icone nome={t.icone} tamanho={24} />
                <strong>{t.nome}</strong>
                <small>{t.detalhe}</small>
              </label>
            ))}
          </fieldset>
        )}
        {comoTutor ? (
          <ul className="demonstracao__lista">
            <li>Veja o dia dos pets na tela Hoje: remédios, passeios e lembretes.</li>
            <li>Abra a carteira de vacinas e veja qual está atrasada e qual vence logo.</li>
            <li>Acompanhe o diário do Messi no hotel e a reserva de ração no pet shop.</li>
            <li>Peça um agendamento e converse com cada lugar pelo app.</li>
          </ul>
        ) : (
          <ul className="demonstracao__lista">
            <li>Veja o dia na tela Hoje e responda aos pedidos de agendamento.</li>
            <li>
              {tipo === 'HOTEL_PET' || tipo === 'CRECHE' || tipo === 'CASA_DE_CUIDADO'
                ? 'Registre a entrada de um pet, escreva no diário e veja chegar no app do tutor.'
                : tipo === 'PET_SHOP'
                  ? 'Separe uma reserva de produtos, registre um banho e receba no balcão.'
                  : 'Registre um atendimento e veja a vacina chegar na carteira do pet.'}
            </li>
            <li>Use “Ver como tutor” para ver o mesmo ciclo pelo app.</li>
          </ul>
        )}
        {erro && <Alerta tipo="erro" titulo={erro} />}
        <Botao larguraTotal carregando={criando} onClick={() => void comecar()}>
          {criando ? (comoTutor ? 'Preparando os pets…' : `Preparando ${escolhido.o}…`) : 'Começar a demonstração'}
        </Botao>
        <p className="demonstracao__nota">Sem cadastro e sem cartão.</p>
      </section>
    </main>
  );
}

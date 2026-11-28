import { useEffect, useState } from 'react';
import { api } from '../../api/cliente';
import { Alerta } from '../../componentes';
import { HorariosDoDono } from './HorariosDoDono';
import { useUsuario } from '../../sessao/useUsuario';
import '../admin/admin.css';
import './horarios.css';

interface Opcao {
  id: string;
  nome: string;
}

/** Horários de atuação dos profissionais e recursos (UC-24, RN29). */
export function Horarios() {
  const usuario = useUsuario();
  const empresaId = usuario?.empresaId ?? '';
  const podeEditar = usuario?.permissoes.includes('recurso:editar') ?? false;
  const [profissionais, setProfissionais] = useState<Opcao[]>([]);
  const [recursos, setRecursos] = useState<Opcao[]>([]);
  const [carregou, setCarregou] = useState(false);
  const [selecionado, setSelecionado] = useState('');

  useEffect(() => {
    if (!empresaId) return;
    const caminho = { params: { path: { empresaId } } };
    void Promise.all([
      api.GET('/empresas/{empresaId}/funcionarios', caminho),
      api.GET('/empresas/{empresaId}/recursos', caminho),
    ]).then(([f, r]) => {
      const pessoas = (f.data ?? []).filter((p) => p.ativo !== false).map((p) => ({ id: p.id!, nome: p.nome! }));
      const coisas = (r.data ?? []).filter((x) => x.ativo !== false).map((x) => ({ id: x.id!, nome: x.nome }));
      setProfissionais(pessoas);
      setRecursos(coisas);
      setCarregou(true);
      setSelecionado((atual) => atual || (pessoas[0] ? `f:${pessoas[0].id}` : coisas[0] ? `r:${coisas[0].id}` : ''));
    });
  }, [empresaId]);

  const nenhumDono = carregou && profissionais.length === 0 && recursos.length === 0;

  const escolha = (
    <label className="admin__selecao horarios__dono">
      Profissional ou recurso
      <select value={selecionado} onChange={(e) => setSelecionado(e.target.value)}>
        {profissionais.length > 0 && (
          <optgroup label="Profissionais">
            {profissionais.map((p) => (
              <option key={p.id} value={`f:${p.id}`}>
                {p.nome}
              </option>
            ))}
          </optgroup>
        )}
        {recursos.length > 0 && (
          <optgroup label="Recursos">
            {recursos.map((r) => (
              <option key={r.id} value={`r:${r.id}`}>
                {r.nome}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </label>
  );

  return (
    <div className="pagina pagina--tela">
      <header>
        <h1>Expediente</h1>
        <p className="horarios__subtitulo">Horários de funcionamento de cada profissional e sala, que definem as vagas da agenda.</p>
      </header>

      {nenhumDono ? (
        <Alerta
          tipo="info"
          titulo="Cadastre profissionais ou recursos primeiro"
          mensagem="Os horários de atuação são de cada profissional ou recurso da empresa."
        />
      ) : null}

      {selecionado && (
        <HorariosDoDono empresaId={empresaId} dono={selecionado} podeEditar={podeEditar} filtro={escolha} />
      )}
    </div>
  );
}

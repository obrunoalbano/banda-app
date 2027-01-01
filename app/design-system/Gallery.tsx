"use client";

import { PublicShowList } from "@/components/public/PublicShowList";
import { FinanceEntryStatusBadge } from "@/components/FinanceEntryStatusBadge";
import { ShowPaymentBadge } from "@/components/ShowPaymentBadge";
import { StatusBadge } from "@/components/StatusBadge";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Brand } from "@/components/ui/Brand";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { DangerZone } from "@/components/ui/DangerZone";
import { DetailItem, DetailList, ExternalLink } from "@/components/ui/DetailList";
import { DropdownMenu, DropdownMenuHeader, DropdownMenuLink, DropdownMenuSeparator } from "@/components/ui/DropdownMenu";
import { EmptyState } from "@/components/ui/EmptyState";
import { CheckboxField, CurrencyField, PasswordField, PhoneField, SelectField, TextAreaField, TextField } from "@/components/ui/fields";
import { AccountIcon, AddIcon, DeleteIcon, EditIcon, EmailIcon, KeyIcon, LogoutIcon, ShowIcon, WhatsappIcon } from "@/components/ui/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { Sheet } from "@/components/ui/Sheet";
import { Stat } from "@/components/ui/Stat";
import { showToast } from "@/components/ui/Toast";
import { chipClass } from "@/components/ui/chip";
import { containerClass, menuItemClass, type ButtonVariant } from "@/components/ui/styles";
import { SegmentedLinks } from "@/components/ui/SegmentedLinks";
import { RowLink, Table, Td, Tr } from "@/components/ui/Table";
import { formatCents } from "@/lib/money";
import { useState } from "react";

const TOKENS = [
  ["canvas", "Fundo da página"],
  ["surface", "Cards, tabelas, inputs"],
  ["surface-muted", "Menu, cabeçalho de tabela, filtros"],
  ["surface-sunken", "Hover, código, skeleton"],
  ["line", "Bordas e divisórias"],
  ["line-strong", "Borda de input"],
  ["fg", "Texto principal"],
  ["fg-muted", "Texto secundário"],
  ["fg-subtle", "Labels, metadados"],
  ["primary", "Ação principal"],
  ["danger", "Ação destrutiva"],
  ["focus", "Anel de foco"],
] as const;

const TONES = ["neutral", "info", "success", "warning", "danger"] as const;
const VARIANTS: ButtonVariant[] = ["primary", "secondary", "ghost", "danger", "danger-solid"];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="border-t border-line py-10">
      <h2 className="mb-6 text-lg font-semibold text-fg">{title}</h2>
      {children}
    </section>
  );
}

export function Gallery() {
  const [cents, setCents] = useState<number | null>(150000);
  const [phone, setPhone] = useState("(11) 99999-0000");
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <div className={containerClass}>
      <PageHeader
        title="Design system"
        description="Referência viva dos tokens e componentes. Documentação: docs/design-system.md"
      >
        <Brand />
      </PageHeader>

      <Section id="cores" title="Cores (tokens semânticos)">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {TOKENS.map(([name, use]) => (
            <li key={name} className="overflow-hidden rounded-lg border border-line">
              <div className="h-12" style={{ background: `var(--${name})` }} />
              <div className="p-2">
                <p className="font-mono text-xs text-fg">{name}</p>
                <p className="text-xs text-fg-subtle">{use}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="tipografia" title="Tipografia">
        <div className="space-y-3">
          <p className="text-2xl font-semibold tracking-tight text-fg">Título de página — text-2xl semibold</p>
          <p className="text-lg font-semibold text-fg">Título de seção — text-lg semibold</p>
          <p className="text-base font-semibold text-fg">Título de card — text-base semibold</p>
          <p className="text-sm text-fg">Corpo — text-sm (padrão da interface)</p>
          <p className="text-sm text-fg-muted">Texto secundário — text-sm text-fg-muted</p>
          <p className="text-xs font-medium uppercase tracking-wide text-fg-subtle">Label de detalhe — text-xs uppercase</p>
          <p className="tabular font-mono text-sm text-fg">R$ 1.500,00 · 15/12/2026 · 21:00 (tabular)</p>
        </div>
      </Section>

      <Section id="botoes" title="Botões">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            {VARIANTS.map((v) => (
              <Button key={v} variant={v}>
                {v}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm">Pequeno (sm)</Button>
            <Button>Médio (md)</Button>
            <Button size="lg">Grande (lg)</Button>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="#botoes" icon={AddIcon}>
              Com ícone
            </ButtonLink>
            <Button loading>Salvando…</Button>
            <Button disabled>Desabilitado</Button>
            <ConfirmButton
              label="Abrir confirmação"
              title="Remover?"
              description="Remover o item de exemplo? Esta ação não pode ser desfeita."
              confirmLabel="Remover"
              tone="danger"
              variant="danger"
              onConfirm={async () => null}
            />
            <Button variant="secondary" onClick={() => setSheetOpen(true)}>
              Abrir painel lateral (Sheet)
            </Button>
            <Sheet
              open={sheetOpen}
              onClose={() => setSheetOpen(false)}
              title="Bar do Exemplo"
              description={<Badge tone="warning">Proposta</Badge>}
            >
              <DetailList className="max-w-none">
                <DetailItem label="Cidade">Santos/SP</DetailItem>
                <DetailItem label="WhatsApp">(13) 99999-0000</DetailItem>
              </DetailList>
              <TextAreaField label="Observações" rows={4} defaultValue="Ligar sexta." />
            </Sheet>
            <DropdownMenu
              label="Menu da conta: Ana Demo"
              triggerClassName="flex size-9 items-center justify-center rounded-full border border-line bg-surface-sunken text-sm font-semibold text-fg"
              trigger="AD"
            >
              <DropdownMenuHeader>
                <p className="text-sm font-medium text-fg">Ana Demo</p>
                <p className="text-xs text-fg-subtle">ana@exemplo.com</p>
              </DropdownMenuHeader>
              <DropdownMenuSeparator />
              <DropdownMenuLink href="#acoes" icon={AccountIcon}>
                Minha conta
              </DropdownMenuLink>
              <DropdownMenuLink href="#acoes" icon={KeyIcon}>
                Alterar senha
              </DropdownMenuLink>
              <DropdownMenuSeparator />
              <button type="button" role="menuitem" tabIndex={-1} className={menuItemClass}>
                <LogoutIcon className="size-4 shrink-0" aria-hidden />
                Sair
              </button>
            </DropdownMenu>
          </div>
        </div>
      </Section>

      <Section id="feedback" title="Badges e alertas">
        <div className="mb-6 flex flex-wrap gap-2">
          {TONES.map((t) => (
            <Badge key={t} tone={t}>
              {t}
            </Badge>
          ))}
          <StatusBadge status="NAO_ENVIADO" />
          <StatusBadge status="ENVIADO" />
          <StatusBadge status="FINALIZADO" />
          <ShowPaymentBadge status="PAGO" />
          <ShowPaymentBadge status="AGUARDANDO_PAGAMENTO" />
        </div>
        <div className="mb-6 flex flex-wrap gap-2">
          <button type="button" aria-pressed className={chipClass(true)}>
            Todos (3)
          </button>
          <button type="button" aria-pressed={false} className={chipClass(false)}>
            Em aberto (2)
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Alert>Erro: email ou senha incorretos.</Alert>
          <Alert tone="success">Dados atualizados.</Alert>
          <Alert tone="warning" title="Copie o token agora">
            Ele não será mostrado de novo.
          </Alert>
          <Alert tone="info">Informação neutra para o usuário.</Alert>
        </div>
        <div className="mt-3">
          <Button variant="secondary" onClick={() => showToast("Show cadastrado.")}>
            Mostrar aviso (toast)
          </Button>
        </div>
      </Section>

      <Section id="bloco-recolhivel" title="Bloco recolhível">
        <Card
          title="Financeiro do show"
          collapseId="galeria:exemplo"
          description="Clique no título para recolher; o estado fica salvo no aparelho."
          actions={
            <Button variant="secondary" size="sm">
              Ação
            </Button>
          }
        >
          <p className="text-sm text-fg-muted">Conteúdo do bloco. As ações continuam visíveis com ele recolhido.</p>
        </Card>
      </Section>

      <Section id="formularios" title="Formulário">
        <Card title="Card com formulário" description="Campos com label ligado, obrigatórios com *.">
          <form className="grid max-w-xl gap-4 sm:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
            <TextField label="Nome da casa" className="sm:col-span-2" required defaultValue="Bar do Zé" />
            <PhoneField label="Telefone" value={phone} onValueChange={setPhone} />
            <PasswordField label="Senha" autoComplete="new-password" defaultValue="senha-de-exemplo" />
            <SelectField label="Status de envio" defaultValue="ENVIADO">
              <option value="NAO_ENVIADO">Não enviado</option>
              <option value="ENVIADO">Enviado</option>
            </SelectField>
            <CurrencyField
              label="Cachê"
              className="sm:col-span-2"
              value={cents}
              onValueChange={setCents}
              hint="Digite só números: 150000 → 1.500,00"
            />
            <TextAreaField label="Observações" className="sm:col-span-2" rows={2} />
            <CheckboxField
              label="Mostrar na agenda pública"
              className="sm:col-span-2"
              defaultChecked
              hint="Checkbox com dica: opções liga/desliga dentro de formulários."
            />
          </form>
        </Card>
      </Section>

      <Section id="detalhe" title="Lista de detalhes">
        <DetailList>
          <DetailItem label="Email" wide>
            <ExternalLink href="mailto:contato@exemplo.com" icon={EmailIcon}>
              contato@exemplo.com
            </ExternalLink>
          </DetailItem>
          <DetailItem label="WhatsApp">
            <ExternalLink href="https://wa.me/5511999990000" icon={WhatsappIcon}>
              (11) 99999-0000
            </ExternalLink>
          </DetailItem>
          <DetailItem label="Cachê" numeric>
            {formatCents(150000)}
          </DetailItem>
          <DetailItem label="Instagram">{null}</DetailItem>
        </DetailList>
        <DangerZone title="Remover casa">
          <Button variant="danger" icon={DeleteIcon}>
            Remover
          </Button>
        </DangerZone>
      </Section>

      <Section id="indicadores" title="Indicadores (Stat)">
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Recebido" value={formatCents(650000)} />
          <Stat label="A receber" value={formatCents(150000)} hint={`${formatCents(150000)} atrasado`} />
          <Stat label="Resultado" value={formatCents(-12000)} hint="Receitas − despesas" tone="danger" />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <ShowPaymentBadge status="AGUARDANDO_PAGAMENTO" overdue />
          <FinanceEntryStatusBadge status="PAGO" />
          <FinanceEntryStatusBadge status="PENDENTE" />
          <FinanceEntryStatusBadge status="ATRASADO" />
        </div>
      </Section>

      <Section id="tabela" title="Tabela (vira cards no mobile)">
        <SegmentedLinks
          label="Período"
          options={[
            { href: "#tabela", label: "Próximos", count: 2, current: true },
            { href: "#tabela-anteriores", label: "Anteriores", count: 14, current: false },
          ]}
        />
        <Table
          caption="Exemplo"
          headers={[{ label: "Casa" }, { label: "Cachê" }, { label: "Pagamento" }, { label: "Ações", align: "right" }]}
        >
          {[
            ["Bar do Zé", 150000, "PAGO"],
            ["Evento Particular", null, "AGUARDANDO_PAGAMENTO"],
          ].map(([name, value, status]) => (
            <Tr key={String(name)}>
              <Td label="Casa" strong>
                <RowLink href="#tabela">{name}</RowLink>
              </Td>
              <Td label="Cachê" numeric>
                {formatCents(value as number | null)}
              </Td>
              <Td label="Pagamento">
                <ShowPaymentBadge status={status as "PAGO" | "AGUARDANDO_PAGAMENTO"} />
              </Td>
              <Td label="Ações" align="right" cardHidden>
                <ButtonLink href="#tabela" variant="ghost" size="sm" icon={EditIcon} tabIndex={-1}>
                  Detalhes
                </ButtonLink>
              </Td>
            </Tr>
          ))}
        </Table>
        <Pagination page={2} total={130} basePath="/design-system" />
      </Section>

      <Section id="agenda-publica" title="Agenda pública (página /b/[slug] e widget)">
        <PublicShowList
          shows={[
            {
              id: "1",
              date: "2026-12-15",
              time: "21:00",
              status: "scheduled",
              title: "Bar do Zé",
              venue: { name: "Bar do Zé", city: "Santos", state: "SP" },
              city: "Santos",
              state: "SP",
              ticketUrl: "https://exemplo.com/ingressos",
            },
            {
              id: "2",
              date: "2026-12-20",
              time: "20:00",
              status: "cancelled",
              title: "Evento particular",
              venue: null,
              city: "Campinas",
              state: "SP",
              ticketUrl: null,
            },
          ]}
        />
      </Section>

      <Section id="vazio" title="Estado vazio e código">
        <div className="grid gap-4 lg:grid-cols-2">
          <EmptyState
            icon={ShowIcon}
            title="Nenhum show cadastrado"
            description="Registre seus shows para controlar cachê e pagamento."
            action={{ href: "#vazio", label: "Cadastrar o primeiro show", primary: true }}
          />
          <CodeBlock label="Endpoint" copyable>
            https://exemplo.com/api/leads/ingest
          </CodeBlock>
        </div>
      </Section>
    </div>
  );
}

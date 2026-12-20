"use client";

import { useState, type ReactNode } from "react";
import AddIcon from "@mui/icons-material/Add";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";

import { ROLE_LABELS } from "@/lib/auth";
import { formatDate, formatUsd } from "@/lib/format";
import {
  ESTADO_APTO_LABELS,
  ROL_CONTACTO_LABELS,
  TIPO_APTO_LABELS,
  type AptoRow,
  type LocalRow,
  type PerfilRow,
  type PersonaRow,
  type VinculoRow,
} from "@/lib/padron";

import {
  removeVinculo,
  toggleApto,
  toggleGasApto,
  toggleLocal,
  togglePerfil,
} from "./actions";
import {
  AptoFormDialog,
  LocalFormDialog,
  PersonaFormDialog,
  VinculoFormDialog,
} from "./padron-forms";

type Props = {
  aptos: AptoRow[];
  personas: PersonaRow[];
  vinculos: VinculoRow[];
  locales: LocalRow[];
  perfiles: PerfilRow[];
  notice: string | null;
  error: string | null;
};

type DialogState =
  | { kind: "apto"; initial: AptoRow | null }
  | { kind: "persona"; initial: PersonaRow | null }
  | { kind: "vinculo" }
  | { kind: "local"; initial: LocalRow | null }
  | null;

const numberCellSx = { whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" } as const;

function TabPanel({
  value,
  index,
  children,
}: {
  value: number;
  index: number;
  children: ReactNode;
}) {
  if (value !== index) return null;
  return <Box sx={{ pt: 2 }}>{children}</Box>;
}

export function PadronClient({
  aptos,
  personas,
  vinculos,
  locales,
  perfiles,
  notice,
  error,
}: Props) {
  const [tab, setTab] = useState(0);
  const [dialog, setDialog] = useState<DialogState>(null);

  const aptoById = new Map(aptos.map((apto) => [apto.id, apto]));
  const personaByCedula = new Map(personas.map((persona) => [persona.cedula, persona]));

  const closeDialog = () => setDialog(null);

  return (
    <Stack spacing={3}>
      <Stack spacing={0.75}>
        <Typography variant="overline" color="primary.main" sx={{ letterSpacing: 1.5 }}>
          Administración
        </Typography>
        <Typography variant="h4" component="h1">
          Padrón y usuarios
        </Typography>
        <Typography color="text.secondary" sx={{ maxWidth: 720 }}>
          Apartamentos, propietarios e inquilinos, locales comerciales y cuentas
          de acceso. Solo el administrador puede modificar estos datos.
        </Typography>
      </Stack>

      {notice ? <Alert severity="success">{notice}</Alert> : null}
      {error ? <Alert severity="error">{error}</Alert> : null}

      <Card>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Tabs
            value={tab}
            onChange={(_event, next) => setTab(Number(next))}
            variant="scrollable"
            scrollButtons="auto"
            aria-label="Secciones del padrón"
          >
            <Tab label={`Apartamentos (${aptos.length})`} />
            <Tab label={`Personas (${personas.length})`} />
            <Tab label={`Vínculos (${vinculos.length})`} />
            <Tab label={`Locales (${locales.length})`} />
            <Tab label={`Cuentas (${perfiles.length})`} />
          </Tabs>

          <TabPanel value={tab} index={0}>
            <Stack direction="row" sx={{ justifyContent: "flex-end", mb: 2 }}>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => setDialog({ kind: "apto", initial: null })}
              >
                Nuevo apartamento
              </Button>
            </Stack>
            <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1.5 }}>
              <Table size="small" aria-label="Apartamentos" sx={{ minWidth: 820 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Código</TableCell>
                    <TableCell align="right">Piso</TableCell>
                    <TableCell>Tipo</TableCell>
                    <TableCell>Balcón</TableCell>
                    <TableCell align="right">Alícuota</TableCell>
                    <TableCell>Estado</TableCell>
                    <TableCell>Gas</TableCell>
                    <TableCell>Activo</TableCell>
                    <TableCell align="right">Acciones</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {aptos.map((apto) => (
                    <TableRow key={apto.id} hover>
                      <TableCell component="th" scope="row" sx={{ fontWeight: 600 }}>
                        {apto.codigo}
                      </TableCell>
                      <TableCell align="right">{apto.piso}</TableCell>
                      <TableCell>{TIPO_APTO_LABELS[apto.tipo] ?? apto.tipo}</TableCell>
                      <TableCell>{apto.balcon ? "Sí" : "No"}</TableCell>
                      <TableCell align="right" sx={numberCellSx}>
                        {(apto.alicuota * 100).toFixed(6)}%
                      </TableCell>
                      <TableCell>{ESTADO_APTO_LABELS[apto.estado] ?? apto.estado}</TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                          <Chip
                            size="small"
                            label={apto.servicio_gas ? "Con gas" : "Sin gas"}
                            color={apto.servicio_gas ? "primary" : "default"}
                            variant="outlined"
                          />
                          <form action={toggleGasApto}>
                            <input type="hidden" name="id" value={apto.id} />
                            <input
                              type="hidden"
                              name="servicioGas"
                              value={apto.servicio_gas ? "" : "si"}
                            />
                            <Button size="small" type="submit" variant="text">
                              {apto.servicio_gas ? "Quitar gas" : "Dar gas"}
                            </Button>
                          </form>
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={apto.activo ? "Activo" : "Inactivo"}
                          color={apto.activo ? "success" : "default"}
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => setDialog({ kind: "apto", initial: apto })}
                          >
                            Editar
                          </Button>
                          <form action={toggleApto}>
                            <input type="hidden" name="id" value={apto.id} />
                            <input type="hidden" name="activo" value={apto.activo ? "" : "si"} />
                            <Button
                              size="small"
                              type="submit"
                              variant="outlined"
                              color={apto.activo ? "warning" : "success"}
                            >
                              {apto.activo ? "Desactivar" : "Activar"}
                            </Button>
                          </form>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </TabPanel>

          <TabPanel value={tab} index={1}>
            <Stack direction="row" sx={{ justifyContent: "flex-end", mb: 2 }}>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => setDialog({ kind: "persona", initial: null })}
              >
                Nueva persona
              </Button>
            </Stack>
            <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1.5 }}>
              <Table size="small" aria-label="Personas" sx={{ minWidth: 720 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Cédula</TableCell>
                    <TableCell>Nombre</TableCell>
                    <TableCell>Teléfono</TableCell>
                    <TableCell>Correo</TableCell>
                    <TableCell align="right">Acciones</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {personas.map((persona) => (
                    <TableRow key={persona.cedula} hover>
                      <TableCell component="th" scope="row" sx={{ fontWeight: 600 }}>
                        {persona.cedula}
                      </TableCell>
                      <TableCell>{persona.nombre}</TableCell>
                      <TableCell>{persona.telefono ?? "—"}</TableCell>
                      <TableCell>{persona.email ?? "—"}</TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => setDialog({ kind: "persona", initial: persona })}
                        >
                          Editar
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </TabPanel>

          <TabPanel value={tab} index={2}>
            <Stack direction="row" sx={{ justifyContent: "flex-end", mb: 2 }}>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => setDialog({ kind: "vinculo" })}
              >
                Nuevo vínculo
              </Button>
            </Stack>
            <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1.5 }}>
              <Table size="small" aria-label="Vínculos" sx={{ minWidth: 820 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Apartamento</TableCell>
                    <TableCell>Persona</TableCell>
                    <TableCell>Rol</TableCell>
                    <TableCell>Titular</TableCell>
                    <TableCell>Vigente desde</TableCell>
                    <TableCell>Vigente hasta</TableCell>
                    <TableCell align="right">Acciones</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {vinculos.map((vinculo) => {
                    const apto = aptoById.get(vinculo.apto_id);
                    const persona = personaByCedula.get(vinculo.cedula);
                    return (
                      <TableRow key={vinculo.id} hover>
                        <TableCell component="th" scope="row" sx={{ fontWeight: 600 }}>
                          {apto?.codigo ?? "—"}
                        </TableCell>
                        <TableCell>
                          {persona?.nombre ?? vinculo.cedula}
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ display: "block" }}
                          >
                            {vinculo.cedula}
                          </Typography>
                        </TableCell>
                        <TableCell>{ROL_CONTACTO_LABELS[vinculo.rol] ?? vinculo.rol}</TableCell>
                        <TableCell>{vinculo.es_titular ? "Sí" : "No"}</TableCell>
                        <TableCell>{formatDate(vinculo.vigente_desde)}</TableCell>
                        <TableCell>{formatDate(vinculo.vigente_hasta)}</TableCell>
                        <TableCell align="right">
                          <form action={removeVinculo}>
                            <input type="hidden" name="id" value={vinculo.id} />
                            <Button size="small" type="submit" variant="outlined" color="error">
                              Eliminar
                            </Button>
                          </form>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          </TabPanel>

          <TabPanel value={tab} index={3}>
            <Stack direction="row" sx={{ justifyContent: "flex-end", mb: 2 }}>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => setDialog({ kind: "local", initial: null })}
              >
                Nuevo local
              </Button>
            </Stack>
            <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1.5 }}>
              <Table size="small" aria-label="Locales" sx={{ minWidth: 900 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Nombre</TableCell>
                    <TableCell align="right">Cuota USD</TableCell>
                    <TableCell>Encargado</TableCell>
                    <TableCell>Teléfono</TableCell>
                    <TableCell>Contrato</TableCell>
                    <TableCell>Activo</TableCell>
                    <TableCell align="right">Acciones</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {locales.map((local) => (
                    <TableRow key={local.id} hover>
                      <TableCell component="th" scope="row" sx={{ fontWeight: 600 }}>
                        {local.nombre}
                      </TableCell>
                      <TableCell align="right" sx={numberCellSx}>
                        {formatUsd(local.cuota_usd)}
                      </TableCell>
                      <TableCell>{local.encargado ?? "—"}</TableCell>
                      <TableCell>{local.telefono ?? "—"}</TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {local.contrato_inicio
                          ? `${formatDate(local.contrato_inicio)} – ${formatDate(local.contrato_fin)}`
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={local.activo ? "Activo" : "Inactivo"}
                          color={local.activo ? "success" : "default"}
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => setDialog({ kind: "local", initial: local })}
                          >
                            Editar
                          </Button>
                          <form action={toggleLocal}>
                            <input type="hidden" name="id" value={local.id} />
                            <input type="hidden" name="activo" value={local.activo ? "" : "si"} />
                            <Button
                              size="small"
                              type="submit"
                              variant="outlined"
                              color={local.activo ? "warning" : "success"}
                            >
                              {local.activo ? "Desactivar" : "Activar"}
                            </Button>
                          </form>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </TabPanel>

          <TabPanel value={tab} index={4}>
            <Alert severity="info" sx={{ mb: 2 }}>
              Las cuentas de apartamento se crean con{" "}
              <code>npm run provision:aptos</code>; aquí puedes activarlas o
              desactivarlas. Las claves temporales se gestionan en{" "}
              <em>Claves</em> del panel.
            </Alert>
            <TableContainer sx={{ border: 1, borderColor: "divider", borderRadius: 1.5 }}>
              <Table size="small" aria-label="Cuentas" sx={{ minWidth: 820 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Usuario</TableCell>
                    <TableCell>Rol</TableCell>
                    <TableCell>Apartamento</TableCell>
                    <TableCell>Primer ingreso</TableCell>
                    <TableCell>Estado</TableCell>
                    <TableCell align="right">Acciones</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {perfiles.map((perfil) => {
                    const apto = perfil.apto_id ? aptoById.get(perfil.apto_id) : null;
                    const onboardingPendiente =
                      perfil.rol === "VECINO" &&
                      (perfil.debe_cambiar_password || !perfil.seguridad_configurada);
                    return (
                      <TableRow key={perfil.auth_uid} hover>
                        <TableCell component="th" scope="row" sx={{ fontWeight: 600 }}>
                          {perfil.usuario ?? "—"}
                        </TableCell>
                        <TableCell>{ROLE_LABELS[perfil.rol] ?? perfil.rol}</TableCell>
                        <TableCell>{apto?.codigo ?? "—"}</TableCell>
                        <TableCell>
                          {perfil.rol === "VECINO"
                            ? onboardingPendiente
                              ? "Pendiente"
                              : "Completado"
                            : "—"}
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={perfil.activo ? "Activo" : "Inactivo"}
                            color={perfil.activo ? "success" : "default"}
                            variant="outlined"
                          />
                        </TableCell>
                        <TableCell align="right">
                          <form action={togglePerfil}>
                            <input type="hidden" name="authUid" value={perfil.auth_uid} />
                            <input type="hidden" name="activo" value={perfil.activo ? "" : "si"} />
                            <Button
                              size="small"
                              type="submit"
                              variant="outlined"
                              color={perfil.activo ? "warning" : "success"}
                            >
                              {perfil.activo ? "Desactivar" : "Activar"}
                            </Button>
                          </form>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          </TabPanel>
        </CardContent>
      </Card>

      <AptoFormDialog
        key={dialog?.kind === "apto" ? (dialog.initial?.id ?? "nuevo") : "apto-cerrado"}
        open={dialog?.kind === "apto"}
        onClose={closeDialog}
        initial={dialog?.kind === "apto" ? dialog.initial : null}
      />
      <PersonaFormDialog
        key={dialog?.kind === "persona" ? (dialog.initial?.cedula ?? "nuevo") : "persona-cerrado"}
        open={dialog?.kind === "persona"}
        onClose={closeDialog}
        initial={dialog?.kind === "persona" ? dialog.initial : null}
      />
      <VinculoFormDialog
        key="vinculo"
        open={dialog?.kind === "vinculo"}
        onClose={closeDialog}
        aptos={aptos}
        personas={personas}
      />
      <LocalFormDialog
        key={dialog?.kind === "local" ? (dialog.initial?.id ?? "nuevo") : "local-cerrado"}
        open={dialog?.kind === "local"}
        onClose={closeDialog}
        initial={dialog?.kind === "local" ? dialog.initial : null}
      />
    </Stack>
  );
}

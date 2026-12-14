"use client";

import { useActionState, useState } from "react";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Checkbox from "@mui/material/Checkbox";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

import {
  adminResetPassword,
  type AdminResetState,
} from "./actions";

const initialState: AdminResetState = {};

type PendingRequest = {
  id: string;
  auth_uid: string | null;
  usuario: string | null;
  apto_id: string | null;
  origen: string;
  nota: string | null;
  created_at: string;
};

type Vecino = {
  auth_uid: string;
  usuario: string | null;
  apto_id: string | null;
  debe_cambiar_password: boolean;
  seguridad_configurada: boolean;
  activo: boolean;
};

type Props = {
  requests: PendingRequest[];
  vecinos: Vecino[];
  aptosPorId: Record<string, string>;
};

function TemporaryPassword({ state }: { state: AdminResetState }) {
  if (!state.password) return null;

  return (
    <Alert severity="success">
      <Stack spacing={1}>
        <Typography variant="body2">
          Clave temporal para <strong>{state.usuario}</strong>. Se muestra una
          sola vez.
        </Typography>
        <Box
          component="code"
          sx={{
            display: "block",
            p: 1.5,
            borderRadius: 1,
            bgcolor: "background.default",
            fontSize: "1rem",
            letterSpacing: 1,
          }}
        >
          {state.password}
        </Box>
        <Button
          type="button"
          size="small"
          variant="outlined"
          onClick={() => {
            void navigator.clipboard.writeText(state.password ?? "");
          }}
          sx={{ alignSelf: "flex-start" }}
        >
          Copiar clave
        </Button>
      </Stack>
    </Alert>
  );
}

function ResetForm({
  authUid,
  label,
}: {
  authUid: string;
  label: string;
}) {
  const [state, formAction, pending] = useActionState(
    adminResetPassword,
    initialState,
  );

  return (
    <Stack component="form" action={formAction} spacing={2}>
      <input type="hidden" name="authUid" value={authUid} />
      <FormControlLabel
        control={<Checkbox name="clearSecurity" value="si" />}
        label="Borrar también las preguntas de seguridad"
      />
      <Button type="submit" variant="contained" disabled={pending}>
        {pending ? "Procesando..." : label}
      </Button>
      {state.error ? <Alert severity="error">{state.error}</Alert> : null}
      <TemporaryPassword state={state} />
    </Stack>
  );
}

function ManualReset({
  vecinos,
  aptosPorId,
}: {
  vecinos: Vecino[];
  aptosPorId: Record<string, string>;
}) {
  const [authUid, setAuthUid] = useState("");
  const [state, formAction, pending] = useActionState(
    adminResetPassword,
    initialState,
  );

  return (
    <Stack component="form" action={formAction} spacing={2}>
      <TextField
        name="authUid"
        label="Cuenta de vecino"
        select
        value={authUid}
        onChange={(event) => setAuthUid(event.target.value)}
        required
        fullWidth
      >
        <MenuItem value="">
          <em>Selecciona una cuenta</em>
        </MenuItem>
        {vecinos.map((vecino) => (
          <MenuItem key={vecino.auth_uid} value={vecino.auth_uid}>
            {vecino.usuario ?? "Sin usuario"}
            {vecino.apto_id ? ` · ${aptosPorId[vecino.apto_id] ?? "Apto"}` : ""}
            {!vecino.activo ? " · Inactivo" : ""}
          </MenuItem>
        ))}
      </TextField>
      <FormControlLabel
        control={<Checkbox name="clearSecurity" value="si" />}
        label="Borrar también las preguntas de seguridad"
      />
      <Button type="submit" variant="contained" disabled={pending || !authUid}>
        {pending ? "Procesando..." : "Generar clave temporal"}
      </Button>
      {state.error ? <Alert severity="error">{state.error}</Alert> : null}
      <TemporaryPassword state={state} />
    </Stack>
  );
}

export function AdminResetPanel({ requests, vecinos, aptosPorId }: Props) {
  return (
    <Stack spacing={3}>
      <Alert severity="info">
        Entrega la clave temporal por un canal privado y confirma la identidad
        del vecino. La clave se muestra una sola vez.
      </Alert>

      <Card>
        <CardContent sx={{ p: 3 }}>
          <Typography variant="h6" component="h2" gutterBottom>
            Solicitudes pendientes
          </Typography>
          {requests.length === 0 ? (
            <Typography color="text.secondary" sx={{ mt: 2 }}>
              No hay solicitudes pendientes.
            </Typography>
          ) : (
            <Stack spacing={2.5} sx={{ mt: 2 }}>
              {requests.map((request) => (
                <Card key={request.id} variant="outlined">
                  <CardContent>
                    <Stack spacing={1.5}>
                      <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                          {request.usuario ?? "Sin usuario"}
                        </Typography>
                        <Typography color="text.secondary">
                          {request.apto_id
                            ? `Apto ${aptosPorId[request.apto_id] ?? "—"}`
                            : "Sin apartamento"}
                        </Typography>
                        <Typography color="text.secondary">
                          {new Date(request.created_at).toLocaleString("es-VE")}
                        </Typography>
                      </Stack>
                      <Typography variant="body2" color="text.secondary">
                        Origen: {request.origen}
                      </Typography>
                      {request.nota ? (
                        <Typography variant="body2">{request.nota}</Typography>
                      ) : null}
                      {request.auth_uid ? (
                        <>
                          <Divider />
                          <ResetForm
                            authUid={request.auth_uid}
                            label="Resolver y generar clave temporal"
                          />
                        </>
                      ) : (
                        <Alert severity="warning">
                          La solicitud no tiene una cuenta asociada.
                        </Alert>
                      )}
                    </Stack>
                  </CardContent>
                </Card>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent sx={{ p: 3 }}>
          <Typography variant="h6" component="h2" gutterBottom>
            Reset manual
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Para casos verificados presencialmente o por teléfono.
          </Typography>
          <ManualReset vecinos={vecinos} aptosPorId={aptosPorId} />
        </CardContent>
      </Card>
    </Stack>
  );
}

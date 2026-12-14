"use client";

import { useActionState } from "react";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

import { getSecurityQuestion } from "@/lib/security-questions";

import NextLink from "@/components/next-link";

import { resetPasswordWithAnswers, type ForgotPasswordState } from "./actions";

const initialState: ForgotPasswordState = {};

type Props = {
  usuario: string;
  question1: number;
  question2: number;
};

export function ForgotPasswordForm({ usuario, question1, question2 }: Props) {
  const [state, formAction, pending] = useActionState(
    resetPasswordWithAnswers,
    initialState,
  );

  const first = getSecurityQuestion(question1);
  const second = getSecurityQuestion(question2);

  return (
    <Stack component="form" action={formAction} spacing={2.5} noValidate>
      <input type="hidden" name="usuario" value={usuario} />

      <Alert severity="info">
        Responde tus dos preguntas de seguridad. Si ambas son correctas podrás
        crear una nueva contraseña de inmediato.
      </Alert>

      <Stack spacing={1}>
        <Typography variant="subtitle2">{first?.text}</Typography>
        <TextField
          id="answer1"
          name="answer1"
          label="Respuesta"
          autoComplete="off"
          required
          fullWidth
        />
      </Stack>

      <Stack spacing={1}>
        <Typography variant="subtitle2">{second?.text}</Typography>
        <TextField
          id="answer2"
          name="answer2"
          label="Respuesta"
          autoComplete="off"
          required
          fullWidth
        />
      </Stack>

      <TextField
        id="password"
        name="password"
        label="Nueva contraseña"
        type="password"
        autoComplete="new-password"
        helperText="Mínimo 8 caracteres."
        required
        fullWidth
      />
      <TextField
        id="confirmPassword"
        name="confirmPassword"
        label="Confirmar nueva contraseña"
        type="password"
        autoComplete="new-password"
        required
        fullWidth
      />

      {state.error ? <Alert severity="error">{state.error}</Alert> : null}

      <Button type="submit" variant="contained" size="large" disabled={pending} fullWidth>
        {pending ? "Verificando..." : "Cambiar contraseña"}
      </Button>

      <Button
        component={NextLink}
        href={`/solicitar-reset?usuario=${encodeURIComponent(usuario)}`}
        variant="text"
        size="small"
      >
        No recuerdo mis respuestas
      </Button>
    </Stack>
  );
}

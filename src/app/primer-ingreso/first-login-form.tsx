"use client";

import { useActionState, useState } from "react";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

import {
  SECURITY_QUESTIONS,
  hasWeakQuestionPair,
} from "@/lib/security-questions";

import { completeFirstLogin, type FirstLoginState } from "./actions";

const initialState: FirstLoginState = {};

type Props = {
  usuario: string;
  aptoCodigo: string | null;
};

export function FirstLoginForm({ usuario, aptoCodigo }: Props) {
  const [state, formAction, pending] = useActionState(
    completeFirstLogin,
    initialState,
  );
  const [question1, setQuestion1] = useState(0);
  const [question2, setQuestion2] = useState(0);

  const weakPair = hasWeakQuestionPair(question1, question2);

  return (
    <Stack component="form" action={formAction} spacing={3} noValidate>
      <Alert severity="info">
        {aptoCodigo ? `Apartamento ${aptoCodigo}. ` : ""}
        Usuario <strong>{usuario}</strong>. Este es tu primer ingreso.
      </Alert>

      <Stack spacing={2}>
        <Typography variant="h6" component="h2">
          Cambia tu contraseña
        </Typography>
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
      </Stack>

      <Divider />

      <Stack spacing={2}>
        <Typography variant="h6" component="h2">
          Preguntas de seguridad
        </Typography>
        <Typography color="text.secondary">
          Elige dos preguntas y guarda las respuestas. Solo tú debes conocerlas.
          Las respuestas no se muestran después de guardarlas.
        </Typography>

        <TextField
          id="question1"
          name="question1"
          label="Pregunta 1"
          select
          value={question1 || ""}
          onChange={(event) => setQuestion1(Number(event.target.value))}
          required
          fullWidth
        >
          <MenuItem value="">
            <em>Selecciona una pregunta</em>
          </MenuItem>
          {SECURITY_QUESTIONS.map((question) => (
            <MenuItem key={question.id} value={question.id}>
              {question.text}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          id="answer1"
          name="answer1"
          label="Respuesta 1"
          autoComplete="off"
          required
          fullWidth
        />

        <TextField
          id="question2"
          name="question2"
          label="Pregunta 2"
          select
          value={question2 || ""}
          onChange={(event) => setQuestion2(Number(event.target.value))}
          required
          fullWidth
        >
          <MenuItem value="">
            <em>Selecciona una pregunta</em>
          </MenuItem>
          {SECURITY_QUESTIONS.map((question) => (
            <MenuItem key={question.id} value={question.id}>
              {question.text}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          id="answer2"
          name="answer2"
          label="Respuesta 2"
          autoComplete="off"
          required
          fullWidth
        />

        {weakPair ? (
          <Alert severity="warning">
            Elegiste dos preguntas fáciles de adivinar. La Junta recomienda
            cambiar al menos una por una pregunta más personal.
          </Alert>
        ) : null}
      </Stack>

      <Divider />

      <FormControlLabel
        control={<Checkbox name="confirmar" value="si" required />}
        label={
          <Typography variant="body2">
            Entiendo que estas dos preguntas y respuestas son mi única
            recuperación automática. Si las olvido, la Junta deberá darme una
            clave temporal. Las guardaré en un lugar seguro.
          </Typography>
        }
      />

      {state.error ? <Alert severity="error">{state.error}</Alert> : null}

      <Button type="submit" variant="contained" size="large" disabled={pending} fullWidth>
        {pending ? "Guardando..." : "Guardar y entrar al panel"}
      </Button>
    </Stack>
  );
}

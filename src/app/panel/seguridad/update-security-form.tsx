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

import {
  updateSecurityQuestions,
  type UpdateSecurityState,
} from "./actions";

const initialState: UpdateSecurityState = {};

type Props = {
  usuario: string;
  defaultQuestion1: number;
  defaultQuestion2: number;
};

export function UpdateSecurityForm({
  usuario,
  defaultQuestion1,
  defaultQuestion2,
}: Props) {
  const [state, formAction, pending] = useActionState(
    updateSecurityQuestions,
    initialState,
  );
  const [question1, setQuestion1] = useState(defaultQuestion1);
  const [question2, setQuestion2] = useState(defaultQuestion2);

  const weakPair = hasWeakQuestionPair(question1, question2);

  return (
    <Stack component="form" action={formAction} spacing={2.5} noValidate>
      <Alert severity="info">
        Usuario <strong>{usuario}</strong>. Para cambiar tus preguntas confirma
        tu contraseña actual.
      </Alert>

      <TextField
        id="currentPassword"
        name="currentPassword"
        label="Contraseña actual"
        type="password"
        autoComplete="current-password"
        required
        fullWidth
      />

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
        label="Nueva respuesta 1"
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
        label="Nueva respuesta 2"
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

      <Divider />

      <FormControlLabel
        control={<Checkbox name="confirmar" value="si" required />}
        label={
          <Typography variant="body2">
            Entiendo que estas dos preguntas y respuestas son mi única
            recuperación automática. Las guardaré en un lugar seguro.
          </Typography>
        }
      />

      {state.error ? <Alert severity="error">{state.error}</Alert> : null}
      {state.success ? <Alert severity="success">{state.success}</Alert> : null}

      <Button type="submit" variant="contained" size="large" disabled={pending} fullWidth>
        {pending ? "Guardando..." : "Guardar preguntas"}
      </Button>
    </Stack>
  );
}

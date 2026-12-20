export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      anuncios: {
        Row: {
          adjunto_path: string | null
          created_at: string
          cuerpo: string
          estado: Database["public"]["Enums"]["estado_anuncio"]
          fecha_publicacion: string | null
          id: string
          publicado_por: string | null
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adjunto_path?: string | null
          created_at?: string
          cuerpo: string
          estado?: Database["public"]["Enums"]["estado_anuncio"]
          fecha_publicacion?: string | null
          id?: string
          publicado_por?: string | null
          titulo: string
          updated_at?: string
        }
        Update: {
          adjunto_path?: string | null
          created_at?: string
          cuerpo?: string
          estado?: Database["public"]["Enums"]["estado_anuncio"]
          fecha_publicacion?: string | null
          id?: string
          publicado_por?: string | null
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "anuncios_publicado_por_fkey"
            columns: ["publicado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["auth_uid"]
          },
        ]
      }
      apto_personas: {
        Row: {
          apto_id: string
          cedula: string
          created_at: string
          es_titular: boolean
          id: string
          rol: Database["public"]["Enums"]["rol_contacto"]
          vigente_desde: string
          vigente_hasta: string | null
        }
        ComputedFields: never
        Insert: {
          apto_id: string
          cedula: string
          created_at?: string
          es_titular?: boolean
          id?: string
          rol?: Database["public"]["Enums"]["rol_contacto"]
          vigente_desde?: string
          vigente_hasta?: string | null
        }
        Update: {
          apto_id?: string
          cedula?: string
          created_at?: string
          es_titular?: boolean
          id?: string
          rol?: Database["public"]["Enums"]["rol_contacto"]
          vigente_desde?: string
          vigente_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "apto_personas_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "aptos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "apto_personas_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "apto_personas_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_morosos"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "apto_personas_cedula_fkey"
            columns: ["cedula"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["cedula"]
          },
        ]
      }
      aptos: {
        Row: {
          activo: boolean
          alicuota: number
          balcon: boolean
          codigo: string
          created_at: string
          estado: Database["public"]["Enums"]["estado_apto"]
          id: string
          piso: number
          servicio_gas: boolean
          tipo: Database["public"]["Enums"]["tipo_apto"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          alicuota: number
          balcon?: boolean
          codigo: string
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_apto"]
          id?: string
          piso: number
          servicio_gas?: boolean
          tipo: Database["public"]["Enums"]["tipo_apto"]
          updated_at?: string
        }
        Update: {
          activo?: boolean
          alicuota?: number
          balcon?: boolean
          codigo?: string
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_apto"]
          id?: string
          piso?: number
          servicio_gas?: boolean
          tipo?: Database["public"]["Enums"]["tipo_apto"]
          updated_at?: string
        }
        Relationships: []
      }
      auditoria: {
        Row: {
          accion: string
          autor_id: string | null
          created_at: string
          datos_antes: Json | null
          datos_despues: Json | null
          id: number
          registro_id: string | null
          tabla: string
        }
        ComputedFields: never
        Insert: {
          accion: string
          autor_id?: string | null
          created_at?: string
          datos_antes?: Json | null
          datos_despues?: Json | null
          id?: never
          registro_id?: string | null
          tabla: string
        }
        Update: {
          accion?: string
          autor_id?: string | null
          created_at?: string
          datos_antes?: Json | null
          datos_despues?: Json | null
          id?: never
          registro_id?: string | null
          tabla?: string
        }
        Relationships: []
      }
      cuotas_especiales: {
        Row: {
          aprobado_por: string | null
          apto_id: string
          concepto: string
          created_at: string
          estado: Database["public"]["Enums"]["estado_cuota"]
          id: string
          monto_usd: number
          motivo: string | null
          periodo_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aprobado_por?: string | null
          apto_id: string
          concepto: string
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_cuota"]
          id?: string
          monto_usd: number
          motivo?: string | null
          periodo_id: string
          updated_at?: string
        }
        Update: {
          aprobado_por?: string | null
          apto_id?: string
          concepto?: string
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_cuota"]
          id?: string
          monto_usd?: number
          motivo?: string | null
          periodo_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cuotas_especiales_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "aptos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuotas_especiales_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "cuotas_especiales_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_morosos"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "cuotas_especiales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "periodos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuotas_especiales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "cuotas_especiales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_finanzas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "cuotas_especiales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "cuotas_especiales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_locales_saldo"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "cuotas_especiales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_mi_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
        ]
      }
      cuotas_gas: {
        Row: {
          apto_id: string
          clasificacion: string | null
          created_at: string
          estado: Database["public"]["Enums"]["estado_cuota"]
          id: string
          monto_bs: number
          monto_usd: number
          observacion: string | null
          pagado_usd: number
          periodo_gas_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          apto_id: string
          clasificacion?: string | null
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_cuota"]
          id?: string
          monto_bs?: number
          monto_usd?: number
          observacion?: string | null
          pagado_usd?: number
          periodo_gas_id: string
          updated_at?: string
        }
        Update: {
          apto_id?: string
          clasificacion?: string | null
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_cuota"]
          id?: string
          monto_bs?: number
          monto_usd?: number
          observacion?: string | null
          pagado_usd?: number
          periodo_gas_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cuotas_gas_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "aptos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuotas_gas_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "cuotas_gas_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_morosos"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "cuotas_gas_periodo_gas_id_fkey"
            columns: ["periodo_gas_id"]
            isOneToOne: false
            referencedRelation: "periodos_gas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuotas_gas_periodo_gas_id_fkey"
            columns: ["periodo_gas_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["periodo_gas_id"]
          },
        ]
      }
      cuotas_locales: {
        Row: {
          created_at: string
          estado: Database["public"]["Enums"]["estado_cuota"]
          id: string
          local_id: string
          monto_bs: number
          monto_usd: number
          pagado_usd: number
          periodo_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_cuota"]
          id?: string
          local_id: string
          monto_bs?: number
          monto_usd?: number
          pagado_usd?: number
          periodo_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_cuota"]
          id?: string
          local_id?: string
          monto_bs?: number
          monto_usd?: number
          pagado_usd?: number
          periodo_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cuotas_locales_local_id_fkey"
            columns: ["local_id"]
            isOneToOne: false
            referencedRelation: "locales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuotas_locales_local_id_fkey"
            columns: ["local_id"]
            isOneToOne: false
            referencedRelation: "v_locales_reporte"
            referencedColumns: ["local_id"]
          },
          {
            foreignKeyName: "cuotas_locales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "periodos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuotas_locales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "cuotas_locales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_finanzas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "cuotas_locales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "cuotas_locales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_locales_saldo"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "cuotas_locales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_mi_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
        ]
      }
      egresos: {
        Row: {
          created_at: string
          cuenta_origen: Database["public"]["Enums"]["cuenta"]
          descripcion: string
          factura: string | null
          fecha: string | null
          id: string
          idempotency_key: string | null
          imputado_a: Database["public"]["Enums"]["imputacion_egreso"]
          monto_bs: number
          monto_usd: number | null
          observacion: string | null
          periodo_id: string
          proveedor: string | null
          tasa: number | null
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cuenta_origen: Database["public"]["Enums"]["cuenta"]
          descripcion: string
          factura?: string | null
          fecha?: string | null
          id?: string
          idempotency_key?: string | null
          imputado_a?: Database["public"]["Enums"]["imputacion_egreso"]
          monto_bs: number
          monto_usd?: number | null
          observacion?: string | null
          periodo_id: string
          proveedor?: string | null
          tasa?: number | null
          tipo?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          cuenta_origen?: Database["public"]["Enums"]["cuenta"]
          descripcion?: string
          factura?: string | null
          fecha?: string | null
          id?: string
          idempotency_key?: string | null
          imputado_a?: Database["public"]["Enums"]["imputacion_egreso"]
          monto_bs?: number
          monto_usd?: number | null
          observacion?: string | null
          periodo_id?: string
          proveedor?: string | null
          tasa?: number | null
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "egresos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "periodos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "egresos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "egresos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_finanzas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "egresos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "egresos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_locales_saldo"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "egresos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_mi_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
        ]
      }
      incidencia_eventos: {
        Row: {
          autor_id: string | null
          created_at: string
          estado: Database["public"]["Enums"]["estado_incidencia"] | null
          id: string
          incidencia_id: string
          observacion: string | null
        }
        ComputedFields: never
        Insert: {
          autor_id?: string | null
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_incidencia"] | null
          id?: string
          incidencia_id: string
          observacion?: string | null
        }
        Update: {
          autor_id?: string | null
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_incidencia"] | null
          id?: string
          incidencia_id?: string
          observacion?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "incidencia_eventos_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["auth_uid"]
          },
          {
            foreignKeyName: "incidencia_eventos_incidencia_id_fkey"
            columns: ["incidencia_id"]
            isOneToOne: false
            referencedRelation: "incidencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidencia_eventos_incidencia_id_fkey"
            columns: ["incidencia_id"]
            isOneToOne: false
            referencedRelation: "v_incidencias_publicas"
            referencedColumns: ["id"]
          },
        ]
      }
      incidencias: {
        Row: {
          apto_id: string | null
          asignado_a: string | null
          categoria: string | null
          created_at: string
          descripcion: string
          es_anonimo: boolean
          estado: Database["public"]["Enums"]["estado_incidencia"]
          foto_path: string | null
          id: string
          reportante_id: string | null
          ubicacion: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          apto_id?: string | null
          asignado_a?: string | null
          categoria?: string | null
          created_at?: string
          descripcion: string
          es_anonimo?: boolean
          estado?: Database["public"]["Enums"]["estado_incidencia"]
          foto_path?: string | null
          id?: string
          reportante_id?: string | null
          ubicacion?: string | null
          updated_at?: string
        }
        Update: {
          apto_id?: string | null
          asignado_a?: string | null
          categoria?: string | null
          created_at?: string
          descripcion?: string
          es_anonimo?: boolean
          estado?: Database["public"]["Enums"]["estado_incidencia"]
          foto_path?: string | null
          id?: string
          reportante_id?: string | null
          ubicacion?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "incidencias_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "aptos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidencias_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "incidencias_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_morosos"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "incidencias_reportante_id_fkey"
            columns: ["reportante_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["auth_uid"]
          },
        ]
      }
      intentos_reset: {
        Row: {
          created_at: string
          exitoso: boolean
          id: number
          ip_hash: string | null
          usuario: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exitoso?: boolean
          id?: never
          ip_hash?: string | null
          usuario: string
        }
        Update: {
          created_at?: string
          exitoso?: boolean
          id?: never
          ip_hash?: string | null
          usuario?: string
        }
        Relationships: []
      }
      locales: {
        Row: {
          activo: boolean
          contrato_fin: string | null
          contrato_inicio: string | null
          created_at: string
          cuota_usd: number
          encargado: string | null
          id: string
          nombre: string
          telefono: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          contrato_fin?: string | null
          contrato_inicio?: string | null
          created_at?: string
          cuota_usd: number
          encargado?: string | null
          id?: string
          nombre: string
          telefono?: string | null
          updated_at?: string
        }
        Update: {
          activo?: boolean
          contrato_fin?: string | null
          contrato_inicio?: string | null
          created_at?: string
          cuota_usd?: number
          encargado?: string | null
          id?: string
          nombre?: string
          telefono?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      movimientos_banco: {
        Row: {
          conciliado: boolean
          created_at: string
          cuenta: Database["public"]["Enums"]["cuenta"]
          descripcion: string | null
          fecha: string
          id: string
          idempotency_key: string | null
          monto_bs: number
          monto_usd: number | null
          origen: string
          pago_id: string | null
          referencia: string | null
          saldo_banco: number | null
          tasa: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conciliado?: boolean
          created_at?: string
          cuenta: Database["public"]["Enums"]["cuenta"]
          descripcion?: string | null
          fecha: string
          id?: string
          idempotency_key?: string | null
          monto_bs: number
          monto_usd?: number | null
          origen?: string
          pago_id?: string | null
          referencia?: string | null
          saldo_banco?: number | null
          tasa?: number | null
          updated_at?: string
        }
        Update: {
          conciliado?: boolean
          created_at?: string
          cuenta?: Database["public"]["Enums"]["cuenta"]
          descripcion?: string | null
          fecha?: string
          id?: string
          idempotency_key?: string | null
          monto_bs?: number
          monto_usd?: number | null
          origen?: string
          pago_id?: string | null
          referencia?: string | null
          saldo_banco?: number | null
          tasa?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "movimientos_banco_pago_id_fkey"
            columns: ["pago_id"]
            isOneToOne: false
            referencedRelation: "pagos"
            referencedColumns: ["id"]
          },
        ]
      }
      notas_apto: {
        Row: {
          apto_id: string
          autor_id: string | null
          created_at: string
          id: string
          nota: string
          periodo_id: string | null
          visible_vecino: boolean
        }
        ComputedFields: never
        Insert: {
          apto_id: string
          autor_id?: string | null
          created_at?: string
          id?: string
          nota: string
          periodo_id?: string | null
          visible_vecino?: boolean
        }
        Update: {
          apto_id?: string
          autor_id?: string | null
          created_at?: string
          id?: string
          nota?: string
          periodo_id?: string | null
          visible_vecino?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "notas_apto_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "aptos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_apto_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "notas_apto_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_morosos"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "notas_apto_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["auth_uid"]
          },
          {
            foreignKeyName: "notas_apto_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "periodos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_apto_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "notas_apto_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_finanzas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "notas_apto_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "notas_apto_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_locales_saldo"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "notas_apto_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_mi_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
        ]
      }
      otros_ingresos: {
        Row: {
          concepto: string
          created_at: string
          cuenta: Database["public"]["Enums"]["cuenta"]
          fecha: string
          id: string
          idempotency_key: string | null
          monto_bs: number
          monto_usd: number | null
          periodo_id: string
          referencia: string | null
          tasa: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          concepto: string
          created_at?: string
          cuenta: Database["public"]["Enums"]["cuenta"]
          fecha: string
          id?: string
          idempotency_key?: string | null
          monto_bs: number
          monto_usd?: number | null
          periodo_id: string
          referencia?: string | null
          tasa?: number | null
          updated_at?: string
        }
        Update: {
          concepto?: string
          created_at?: string
          cuenta?: Database["public"]["Enums"]["cuenta"]
          fecha?: string
          id?: string
          idempotency_key?: string | null
          monto_bs?: number
          monto_usd?: number | null
          periodo_id?: string
          referencia?: string | null
          tasa?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "otros_ingresos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "periodos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "otros_ingresos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "otros_ingresos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_finanzas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "otros_ingresos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "otros_ingresos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_locales_saldo"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "otros_ingresos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_mi_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
        ]
      }
      pago_aplicaciones: {
        Row: {
          created_at: string
          cuota_especial_id: string | null
          cuota_gas_id: string | null
          cuota_local_id: string | null
          id: string
          monto_usd: number
          pago_id: string
          recibo_condominio_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cuota_especial_id?: string | null
          cuota_gas_id?: string | null
          cuota_local_id?: string | null
          id?: string
          monto_usd: number
          pago_id: string
          recibo_condominio_id?: string | null
        }
        Update: {
          created_at?: string
          cuota_especial_id?: string | null
          cuota_gas_id?: string | null
          cuota_local_id?: string | null
          id?: string
          monto_usd?: number
          pago_id?: string
          recibo_condominio_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pago_aplicaciones_cuota_especial_id_fkey"
            columns: ["cuota_especial_id"]
            isOneToOne: false
            referencedRelation: "cuotas_especiales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pago_aplicaciones_cuota_gas_id_fkey"
            columns: ["cuota_gas_id"]
            isOneToOne: false
            referencedRelation: "cuotas_gas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pago_aplicaciones_cuota_gas_id_fkey"
            columns: ["cuota_gas_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["cuota_gas_id"]
          },
          {
            foreignKeyName: "pago_aplicaciones_cuota_local_id_fkey"
            columns: ["cuota_local_id"]
            isOneToOne: false
            referencedRelation: "cuotas_locales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pago_aplicaciones_cuota_local_id_fkey"
            columns: ["cuota_local_id"]
            isOneToOne: false
            referencedRelation: "v_locales_reporte"
            referencedColumns: ["cuota_local_id"]
          },
          {
            foreignKeyName: "pago_aplicaciones_pago_id_fkey"
            columns: ["pago_id"]
            isOneToOne: false
            referencedRelation: "pagos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pago_aplicaciones_recibo_condominio_id_fkey"
            columns: ["recibo_condominio_id"]
            isOneToOne: false
            referencedRelation: "recibos_condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pago_aplicaciones_recibo_condominio_id_fkey"
            columns: ["recibo_condominio_id"]
            isOneToOne: false
            referencedRelation: "v_mi_estado_cuenta"
            referencedColumns: ["recibo_id"]
          },
        ]
      }
      pagos: {
        Row: {
          anula_pago_id: string | null
          apto_id: string | null
          clasificacion: string | null
          comprobante_path: string | null
          concepto: Database["public"]["Enums"]["concepto_pago"]
          created_at: string
          created_by: string | null
          detalles: NonNullable<Json>
          estado: Database["public"]["Enums"]["estado_pago"]
          fecha_pago: string
          id: string
          idempotency_key: string
          local_id: string | null
          metodo: Database["public"]["Enums"]["metodo_pago"]
          monto_bs: number
          monto_usd: number | null
          periodo_id: string | null
          referencia: string | null
          tasa_bcv: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anula_pago_id?: string | null
          apto_id?: string | null
          clasificacion?: string | null
          comprobante_path?: string | null
          concepto: Database["public"]["Enums"]["concepto_pago"]
          created_at?: string
          created_by?: string | null
          detalles?: NonNullable<Json>
          estado?: Database["public"]["Enums"]["estado_pago"]
          fecha_pago: string
          id?: string
          idempotency_key: string
          local_id?: string | null
          metodo?: Database["public"]["Enums"]["metodo_pago"]
          monto_bs: number
          monto_usd?: never
          periodo_id?: string | null
          referencia?: string | null
          tasa_bcv: number
          updated_at?: string
        }
        Update: {
          anula_pago_id?: string | null
          apto_id?: string | null
          clasificacion?: string | null
          comprobante_path?: string | null
          concepto?: Database["public"]["Enums"]["concepto_pago"]
          created_at?: string
          created_by?: string | null
          detalles?: NonNullable<Json>
          estado?: Database["public"]["Enums"]["estado_pago"]
          fecha_pago?: string
          id?: string
          idempotency_key?: string
          local_id?: string | null
          metodo?: Database["public"]["Enums"]["metodo_pago"]
          monto_bs?: number
          monto_usd?: never
          periodo_id?: string | null
          referencia?: string | null
          tasa_bcv?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pagos_anula_pago_id_fkey"
            columns: ["anula_pago_id"]
            isOneToOne: false
            referencedRelation: "pagos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagos_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "aptos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagos_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "pagos_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_morosos"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "pagos_local_id_fkey"
            columns: ["local_id"]
            isOneToOne: false
            referencedRelation: "locales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagos_local_id_fkey"
            columns: ["local_id"]
            isOneToOne: false
            referencedRelation: "v_locales_reporte"
            referencedColumns: ["local_id"]
          },
          {
            foreignKeyName: "pagos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "periodos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "pagos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_finanzas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "pagos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "pagos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_locales_saldo"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "pagos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_mi_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
        ]
      }
      password_reset_log: {
        Row: {
          actor_id: string | null
          apto_id: string | null
          auth_uid: string | null
          created_at: string
          id: string
          ip_hash: string | null
          metodo: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          apto_id?: string | null
          auth_uid?: string | null
          created_at?: string
          id?: string
          ip_hash?: string | null
          metodo: string
        }
        Update: {
          actor_id?: string | null
          apto_id?: string | null
          auth_uid?: string | null
          created_at?: string
          id?: string
          ip_hash?: string | null
          metodo?: string
        }
        Relationships: [
          {
            foreignKeyName: "password_reset_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["auth_uid"]
          },
          {
            foreignKeyName: "password_reset_log_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "aptos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "password_reset_log_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "password_reset_log_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_morosos"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "password_reset_log_auth_uid_fkey"
            columns: ["auth_uid"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["auth_uid"]
          },
        ]
      }
      perfil_seguridad: {
        Row: {
          actualizado_en: string
          auth_uid: string
          pregunta_1_id: number
          pregunta_2_id: number
          respuesta_1_hash: string
          respuesta_2_hash: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          auth_uid: string
          pregunta_1_id: number
          pregunta_2_id: number
          respuesta_1_hash: string
          respuesta_2_hash: string
        }
        Update: {
          actualizado_en?: string
          auth_uid?: string
          pregunta_1_id?: number
          pregunta_2_id?: number
          respuesta_1_hash?: string
          respuesta_2_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "perfil_seguridad_auth_uid_fkey"
            columns: ["auth_uid"]
            isOneToOne: true
            referencedRelation: "perfiles"
            referencedColumns: ["auth_uid"]
          },
        ]
      }
      perfiles: {
        Row: {
          activo: boolean
          apto_id: string | null
          auth_uid: string
          cedula: string | null
          created_at: string
          debe_cambiar_password: boolean
          rol: Database["public"]["Enums"]["rol"]
          seguridad_configurada: boolean
          updated_at: string
          usuario: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          apto_id?: string | null
          auth_uid: string
          cedula?: string | null
          created_at?: string
          debe_cambiar_password?: boolean
          rol?: Database["public"]["Enums"]["rol"]
          seguridad_configurada?: boolean
          updated_at?: string
          usuario?: string | null
        }
        Update: {
          activo?: boolean
          apto_id?: string | null
          auth_uid?: string
          cedula?: string | null
          created_at?: string
          debe_cambiar_password?: boolean
          rol?: Database["public"]["Enums"]["rol"]
          seguridad_configurada?: boolean
          updated_at?: string
          usuario?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "perfiles_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "aptos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfiles_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "perfiles_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_morosos"
            referencedColumns: ["apto_id"]
          },
        ]
      }
      periodos: {
        Row: {
          anio: number
          created_at: string
          egresos_bs_banco: number | null
          egresos_usd_recibo: number | null
          estado: Database["public"]["Enums"]["estado_periodo"]
          fecha_emision: string | null
          fecha_limite: string | null
          id: string
          mes: number
          observacion: string | null
          tasa_promedio: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anio: number
          created_at?: string
          egresos_bs_banco?: number | null
          egresos_usd_recibo?: number | null
          estado?: Database["public"]["Enums"]["estado_periodo"]
          fecha_emision?: string | null
          fecha_limite?: string | null
          id?: string
          mes: number
          observacion?: string | null
          tasa_promedio?: number | null
          updated_at?: string
        }
        Update: {
          anio?: number
          created_at?: string
          egresos_bs_banco?: number | null
          egresos_usd_recibo?: number | null
          estado?: Database["public"]["Enums"]["estado_periodo"]
          fecha_emision?: string | null
          fecha_limite?: string | null
          id?: string
          mes?: number
          observacion?: string | null
          tasa_promedio?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      periodos_gas: {
        Row: {
          created_at: string
          cuota_usd: number | null
          flete_bs: number | null
          id: string
          litros: number | null
          modalidad: Database["public"]["Enums"]["modalidad_gas"]
          periodo_id: string
          tarifa_litro_usd: number | null
          total_factura_bs: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cuota_usd?: number | null
          flete_bs?: number | null
          id?: string
          litros?: number | null
          modalidad?: Database["public"]["Enums"]["modalidad_gas"]
          periodo_id: string
          tarifa_litro_usd?: number | null
          total_factura_bs?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          cuota_usd?: number | null
          flete_bs?: number | null
          id?: string
          litros?: number | null
          modalidad?: Database["public"]["Enums"]["modalidad_gas"]
          periodo_id?: string
          tarifa_litro_usd?: number | null
          total_factura_bs?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "periodos_gas_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: true
            referencedRelation: "periodos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "periodos_gas_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: true
            referencedRelation: "v_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "periodos_gas_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: true
            referencedRelation: "v_finanzas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "periodos_gas_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: true
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "periodos_gas_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: true
            referencedRelation: "v_locales_saldo"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "periodos_gas_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: true
            referencedRelation: "v_mi_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
        ]
      }
      personas: {
        Row: {
          cedula: string
          created_at: string
          email: string | null
          nombre: string
          telefono: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cedula: string
          created_at?: string
          email?: string | null
          nombre: string
          telefono?: string | null
          updated_at?: string
        }
        Update: {
          cedula?: string
          created_at?: string
          email?: string | null
          nombre?: string
          telefono?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      recibos_condominio: {
        Row: {
          apto_id: string
          created_at: string
          cuota_usd: number
          id: string
          monto_ajustado_usd: number | null
          motivo_ajuste: string | null
          nota_origen: string | null
          pagos_usd: number
          periodo_id: string
          provisional: boolean
          saldo_actual_usd: number
          saldo_anterior_usd: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          apto_id: string
          created_at?: string
          cuota_usd?: number
          id?: string
          monto_ajustado_usd?: number | null
          motivo_ajuste?: string | null
          nota_origen?: string | null
          pagos_usd?: number
          periodo_id: string
          provisional?: boolean
          saldo_actual_usd?: number
          saldo_anterior_usd?: number
          updated_at?: string
        }
        Update: {
          apto_id?: string
          created_at?: string
          cuota_usd?: number
          id?: string
          monto_ajustado_usd?: number | null
          motivo_ajuste?: string | null
          nota_origen?: string | null
          pagos_usd?: number
          periodo_id?: string
          provisional?: boolean
          saldo_actual_usd?: number
          saldo_anterior_usd?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recibos_condominio_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "aptos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recibos_condominio_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "recibos_condominio_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_morosos"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "recibos_condominio_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "periodos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recibos_condominio_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "recibos_condominio_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_finanzas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "recibos_condominio_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "recibos_condominio_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_locales_saldo"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "recibos_condominio_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_mi_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
        ]
      }
      solicitudes_reset: {
        Row: {
          apto_id: string | null
          auth_uid: string | null
          created_at: string
          estado: string
          id: string
          nota: string | null
          origen: string
          resuelta_at: string | null
          resuelta_por: string | null
          usuario: string | null
          verificada: boolean
        }
        ComputedFields: never
        Insert: {
          apto_id?: string | null
          auth_uid?: string | null
          created_at?: string
          estado?: string
          id?: string
          nota?: string | null
          origen?: string
          resuelta_at?: string | null
          resuelta_por?: string | null
          usuario?: string | null
          verificada?: boolean
        }
        Update: {
          apto_id?: string | null
          auth_uid?: string | null
          created_at?: string
          estado?: string
          id?: string
          nota?: string | null
          origen?: string
          resuelta_at?: string | null
          resuelta_por?: string | null
          usuario?: string | null
          verificada?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "solicitudes_reset_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "aptos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_reset_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "solicitudes_reset_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_morosos"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "solicitudes_reset_auth_uid_fkey"
            columns: ["auth_uid"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["auth_uid"]
          },
          {
            foreignKeyName: "solicitudes_reset_resuelta_por_fkey"
            columns: ["resuelta_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["auth_uid"]
          },
        ]
      }
    }
    Views: {
      v_conciliacion: {
        Row: {
          anio: number | null
          mes: number | null
          monto_sin_conciliar_bs: number | null
          movimientos_sin_pago: number | null
          pagos_sin_movimiento: number | null
        }
        ComputedFields: never
        Insert: {
          anio?: number | null
          mes?: number | null
          monto_sin_conciliar_bs?: never
          movimientos_sin_pago?: never
          pagos_sin_movimiento?: never
        }
        Update: {
          anio?: number | null
          mes?: number | null
          monto_sin_conciliar_bs?: never
          movimientos_sin_pago?: never
          pagos_sin_movimiento?: never
        }
        Relationships: []
      }
      v_estado_cuenta: {
        Row: {
          anio: number | null
          egresos_bs_banco: number | null
          egresos_usd: number | null
          egresos_usd_recibo: number | null
          ingresos_usd: number | null
          mes: number | null
          otros_ingresos_usd: number | null
          periodo_id: string | null
          tasa_promedio: number | null
        }
        ComputedFields: never
        Insert: {
          anio?: number | null
          egresos_bs_banco?: number | null
          egresos_usd?: never
          egresos_usd_recibo?: number | null
          ingresos_usd?: never
          mes?: number | null
          otros_ingresos_usd?: never
          periodo_id?: string | null
          tasa_promedio?: number | null
        }
        Update: {
          anio?: number | null
          egresos_bs_banco?: number | null
          egresos_usd?: never
          egresos_usd_recibo?: number | null
          ingresos_usd?: never
          mes?: number | null
          otros_ingresos_usd?: never
          periodo_id?: string | null
          tasa_promedio?: number | null
        }
        Relationships: []
      }
      v_finanzas_reporte: {
        Row: {
          anio: number | null
          egresos_condominio_bs: number | null
          egresos_condominio_usd: number | null
          egresos_fijos_bs: number | null
          egresos_fijos_usd: number | null
          egresos_gas_bs: number | null
          egresos_gas_usd: number | null
          egresos_locales_bs: number | null
          egresos_locales_usd: number | null
          egresos_total_bs: number | null
          egresos_total_usd: number | null
          egresos_variables_bs: number | null
          egresos_variables_usd: number | null
          ingresos_condominio_bs: number | null
          ingresos_condominio_usd: number | null
          ingresos_gas_bs: number | null
          ingresos_gas_usd: number | null
          ingresos_locales_bs: number | null
          ingresos_locales_usd: number | null
          mes: number | null
          otros_ingresos_bs: number | null
          otros_ingresos_usd: number | null
          periodo_id: string | null
        }
        ComputedFields: never
        Insert: {
          anio?: number | null
          egresos_condominio_bs?: never
          egresos_condominio_usd?: never
          egresos_fijos_bs?: never
          egresos_fijos_usd?: never
          egresos_gas_bs?: never
          egresos_gas_usd?: never
          egresos_locales_bs?: never
          egresos_locales_usd?: never
          egresos_total_bs?: never
          egresos_total_usd?: never
          egresos_variables_bs?: never
          egresos_variables_usd?: never
          ingresos_condominio_bs?: never
          ingresos_condominio_usd?: never
          ingresos_gas_bs?: never
          ingresos_gas_usd?: never
          ingresos_locales_bs?: never
          ingresos_locales_usd?: never
          mes?: number | null
          otros_ingresos_bs?: never
          otros_ingresos_usd?: never
          periodo_id?: string | null
        }
        Update: {
          anio?: number | null
          egresos_condominio_bs?: never
          egresos_condominio_usd?: never
          egresos_fijos_bs?: never
          egresos_fijos_usd?: never
          egresos_gas_bs?: never
          egresos_gas_usd?: never
          egresos_locales_bs?: never
          egresos_locales_usd?: never
          egresos_total_bs?: never
          egresos_total_usd?: never
          egresos_variables_bs?: never
          egresos_variables_usd?: never
          ingresos_condominio_bs?: never
          ingresos_condominio_usd?: never
          ingresos_gas_bs?: never
          ingresos_gas_usd?: never
          ingresos_locales_bs?: never
          ingresos_locales_usd?: never
          mes?: number | null
          otros_ingresos_bs?: never
          otros_ingresos_usd?: never
          periodo_id?: string | null
        }
        Relationships: []
      }
      v_gas_mensual: {
        Row: {
          anio: number | null
          apartamentos: number | null
          mes: number | null
          pagado_usd: number | null
          total_bs: number | null
          total_usd: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_gas_reporte: {
        Row: {
          anio: number | null
          apto_codigo: string | null
          apto_id: string | null
          clasificacion: string | null
          cuota_gas_id: string | null
          estado: Database["public"]["Enums"]["estado_cuota"] | null
          mes: number | null
          monto_bs: number | null
          monto_usd: number | null
          observacion: string | null
          pagado_usd: number | null
          pendiente_usd: number | null
          periodo_gas_id: string | null
          periodo_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_incidencias_publicas: {
        Row: {
          categoria: string | null
          created_at: string | null
          descripcion: string | null
          estado: Database["public"]["Enums"]["estado_incidencia"] | null
          id: string | null
          ubicacion: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          created_at?: string | null
          descripcion?: string | null
          estado?: Database["public"]["Enums"]["estado_incidencia"] | null
          id?: string | null
          ubicacion?: string | null
          updated_at?: string | null
        }
        Update: {
          categoria?: string | null
          created_at?: string | null
          descripcion?: string | null
          estado?: Database["public"]["Enums"]["estado_incidencia"] | null
          id?: string | null
          ubicacion?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      v_locales_mensual: {
        Row: {
          anio: number | null
          locales: number | null
          mes: number | null
          pagado_usd: number | null
          total_bs: number | null
          total_usd: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_locales_reporte: {
        Row: {
          anio: number | null
          contrato_fin: string | null
          contrato_inicio: string | null
          cuota_local_id: string | null
          cuota_usd: number | null
          encargado: string | null
          estado: Database["public"]["Enums"]["estado_cuota"] | null
          fecha_limite_pago: string | null
          local_id: string | null
          local_nombre: string | null
          mes: number | null
          monto_bs: number | null
          pagado_banco_bs: number | null
          pagado_efectivo_bs: number | null
          pagado_usd: number | null
          pendiente_usd: number | null
          periodo_id: string | null
          telefono: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "cuotas_locales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "periodos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cuotas_locales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "cuotas_locales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_finanzas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "cuotas_locales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "cuotas_locales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_locales_saldo"
            referencedColumns: ["periodo_id"]
          },
          {
            foreignKeyName: "cuotas_locales_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "v_mi_estado_cuenta"
            referencedColumns: ["periodo_id"]
          },
        ]
      }
      v_locales_saldo: {
        Row: {
          anio: number | null
          egresos_bs: number | null
          egresos_usd: number | null
          ingresos_bs: number | null
          ingresos_usd: number | null
          mes: number | null
          neto_bs: number | null
          neto_usd: number | null
          periodo_id: string | null
          saldo_final_bs: number | null
          saldo_final_usd: number | null
          saldo_inicial_bs: number | null
          saldo_inicial_usd: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_mi_estado_cuenta: {
        Row: {
          anio: number | null
          apto_codigo: string | null
          apto_id: string | null
          cuota_usd: number | null
          estado_periodo: Database["public"]["Enums"]["estado_periodo"] | null
          fecha_emision: string | null
          fecha_limite: string | null
          mes: number | null
          monto_ajustado_usd: number | null
          motivo_ajuste: string | null
          pagos_usd: number | null
          periodo_id: string | null
          provisional: boolean | null
          recibo_id: string | null
          saldo_actual_usd: number | null
          saldo_anterior_usd: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "recibos_condominio_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "aptos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recibos_condominio_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_gas_reporte"
            referencedColumns: ["apto_id"]
          },
          {
            foreignKeyName: "recibos_condominio_apto_id_fkey"
            columns: ["apto_id"]
            isOneToOne: false
            referencedRelation: "v_morosos"
            referencedColumns: ["apto_id"]
          },
        ]
      }
      v_morosos: {
        Row: {
          apto_id: string | null
          codigo: string | null
          deuda_condominio_usd: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_morosos_publico: {
        Row: {
          codigo: string | null
          deuda_condominio_usd: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_relacion_cobranza: {
        Row: {
          anio: number | null
          apto_codigo: string | null
          cuota_usd: number | null
          mes: number | null
          monto_ajustado_usd: number | null
          pagos_usd: number | null
          provisional: boolean | null
          saldo_actual_usd: number | null
          saldo_anterior_usd: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      current_apto_id: { Args: Record<PropertyKey, never>; Returns: string }
      current_rol: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["rol"]
      }
      fn_cambiar_estado_incidencia: {
        Args: {
          p_asignado_a: string
          p_incidencia_id: string
          p_nuevo_estado: Database["public"]["Enums"]["estado_incidencia"]
          p_observacion: string
        }
        Returns: Json
      }
      fn_conciliar_movimiento: {
        Args: { p_movimiento_id: string; p_pago_id: string }
        Returns: Json
      }
      fn_configurar_periodo_gas: {
        Args: {
          p_cuota_usd: number
          p_flete_bs: number
          p_litros: number
          p_modalidad: Database["public"]["Enums"]["modalidad_gas"]
          p_periodo_id: string
          p_tarifa_litro_usd: number
          p_total_factura_bs: number
        }
        Returns: string
      }
      fn_generar_cuotas_gas: {
        Args: { p_periodo_gas_id: string }
        Returns: number
      }
      fn_generar_cuotas_locales: {
        Args: { p_periodo_id: string }
        Returns: number
      }
      fn_registrar_egreso: {
        Args: {
          p_cuenta_origen: Database["public"]["Enums"]["cuenta"]
          p_descripcion: string
          p_factura: string
          p_fecha: string
          p_idempotency_key: string
          p_imputado_a: Database["public"]["Enums"]["imputacion_egreso"]
          p_monto_bs: number
          p_monto_usd: number
          p_observacion: string
          p_periodo_id: string
          p_proveedor: string
          p_tasa: number
          p_tipo: string
        }
        Returns: Json
      }
      fn_registrar_movimiento_banco: {
        Args: {
          p_cuenta: Database["public"]["Enums"]["cuenta"]
          p_descripcion: string
          p_fecha: string
          p_idempotency_key: string
          p_monto_bs: number
          p_monto_usd: number
          p_pago_id: string
          p_referencia: string
          p_saldo_banco: number
          p_tasa: number
        }
        Returns: Json
      }
      fn_registrar_otro_ingreso: {
        Args: {
          p_concepto: string
          p_cuenta: Database["public"]["Enums"]["cuenta"]
          p_fecha: string
          p_idempotency_key: string
          p_monto_bs: number
          p_monto_usd: number
          p_periodo_id: string
          p_referencia: string
          p_tasa: number
        }
        Returns: Json
      }
      fn_registrar_pago_condominio: {
        Args: {
          p_aplicaciones: Json
          p_apto_id: string
          p_comprobante_path: string
          p_confirmo_manual: boolean
          p_fecha_pago: string
          p_idempotency_key: string
          p_metodo: Database["public"]["Enums"]["metodo_pago"]
          p_monto_bs: number
          p_observacion: string
          p_periodo_id: string
          p_referencias: string[]
          p_tasa_bcv: number
        }
        Returns: Json
      }
      fn_registrar_pago_gas: {
        Args: {
          p_apto_id: string
          p_comprobante_path: string
          p_confirmo_manual: boolean
          p_fecha_pago: string
          p_idempotency_key: string
          p_metodo: Database["public"]["Enums"]["metodo_pago"]
          p_monto_bs: number
          p_observacion: string
          p_periodo_gas_id: string
          p_referencia: string
          p_tasa_bcv: number
        }
        Returns: Json
      }
      fn_registrar_pago_local: {
        Args: {
          p_comprobante_path: string
          p_confirmo_manual: boolean
          p_fecha_pago: string
          p_idempotency_key: string
          p_local_id: string
          p_metodo: Database["public"]["Enums"]["metodo_pago"]
          p_monto_bs: number
          p_observacion: string
          p_periodo_id: string
          p_referencia: string
          p_tasa_bcv: number
        }
        Returns: Json
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_contador: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      concepto_pago: "condominio" | "gas" | "local" | "especial"
      cuenta: "condominio" | "locales" | "gas"
      estado_anuncio: "borrador" | "publicado" | "archivado"
      estado_apto: "ocupado" | "vacio"
      estado_cuota:
        | "pendiente"
        | "parcial"
        | "pagada"
        | "exenta"
        | "cuenta_por_cobrar"
      estado_incidencia: "pendiente" | "en_proceso" | "resuelto" | "cerrado"
      estado_pago:
        | "pendiente"
        | "validado"
        | "rechazado"
        | "devuelto"
        | "sin_asignar"
      estado_periodo: "abierto" | "cerrado"
      imputacion_egreso:
        | "recibo_condominio"
        | "cuenta_locales"
        | "cuenta_gas"
        | "fuera_recibo"
      metodo_pago: "transferencia" | "efectivo" | "cruce" | "descuento" | "otro"
      modalidad_gas: "fija_usd" | "consumo_prorrateado" | "manual"
      rol: "ADMIN" | "VECINO" | "CONTADOR"
      rol_contacto: "propietario" | "inquilino" | "contacto"
      tipo_apto: "apartamento" | "planta_baja"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      concepto_pago: ["condominio", "gas", "local", "especial"],
      cuenta: ["condominio", "locales", "gas"],
      estado_anuncio: ["borrador", "publicado", "archivado"],
      estado_apto: ["ocupado", "vacio"],
      estado_cuota: [
        "pendiente",
        "parcial",
        "pagada",
        "exenta",
        "cuenta_por_cobrar",
      ],
      estado_incidencia: ["pendiente", "en_proceso", "resuelto", "cerrado"],
      estado_pago: [
        "pendiente",
        "validado",
        "rechazado",
        "devuelto",
        "sin_asignar",
      ],
      estado_periodo: ["abierto", "cerrado"],
      imputacion_egreso: [
        "recibo_condominio",
        "cuenta_locales",
        "cuenta_gas",
        "fuera_recibo",
      ],
      metodo_pago: ["transferencia", "efectivo", "cruce", "descuento", "otro"],
      modalidad_gas: ["fija_usd", "consumo_prorrateado", "manual"],
      rol: ["ADMIN", "VECINO", "CONTADOR"],
      rol_contacto: ["propietario", "inquilino", "contacto"],
      tipo_apto: ["apartamento", "planta_baja"],
    },
  },
} as const

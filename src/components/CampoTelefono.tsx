import { useId, useMemo, useState, type ChangeEvent } from 'react';
import {
  Combobox, Group, Input, InputBase, Text, TextInput, useCombobox, type MantineSize,
} from '@mantine/core';
import {
  formatearMientrasEscribe, leerPegadoInternacional, opcionesPaises, prefijoDe, prolijar,
  type TelefonoEntrada,
} from '../telefono';
import { urlBandera } from '../banderas';
import { normalizarTexto } from '../formato';

interface Props {
  value: TelefonoEntrada;
  onChange: (v: TelefonoEntrada) => void;
  size?: MantineSize;
  label?: string;
  error?: string | null;
  required?: boolean;
}

/* Bandera 3:2 con un borde finito: la de Argentina (blanca y celeste) sobre el
   fondo blanco del campo se perdía sin él. `alt` vacío: el nombre del país ya
   lo dicen el aria-label y la lista, y sin señal la imagen desaparece sin
   dejar texto suelto. */
function Bandera({ pais, lazy = false }: { pais: string; lazy?: boolean }) {
  const src = urlBandera(pais);
  if (!src) return <span style={{ width: 24, flexShrink: 0 }} />;
  return (
    <img
      src={src}
      alt=""
      width={24}
      height={16}
      loading={lazy ? 'lazy' : undefined}
      style={{
        flexShrink: 0,
        display: 'block',
        borderRadius: 2,
        boxShadow: '0 0 0 1px var(--mantine-color-gray-4)',
      }}
    />
  );
}

/**
 * Teléfono en dos partes, como en RodeoControl: el PAÍS (bandera + prefijo,
 * `+54`) y el número sin prefijo, que sólo acepta dígitos y se agrupa
 * mientras se escribe. La lógica vive en `src/telefono.ts`; quien lo usa
 * valida y guarda con el esquema de `validaciones.ts`, que lo deja en formato
 * internacional. El país arranca en el del aparato (`paisDelAparato`).
 */
export default function CampoTelefono({
  value, onChange, size = 'md', label = 'Teléfono', error, required,
}: Props) {
  const id = useId();
  const [busqueda, setBusqueda] = useState('');
  const combobox = useCombobox({
    onDropdownClose: () => { combobox.resetSelectedOption(); setBusqueda(''); },
    onDropdownOpen: () => combobox.focusSearchInput(),
  });

  const todas = useMemo(() => opcionesPaises(), []);
  const actual = todas.find((o) => o.pais === value.pais);
  const filtradas = useMemo(() => {
    const q = normalizarTexto(busqueda).replace(/^\+/, '');
    if (!q) return todas;
    return todas.filter((o) => normalizarTexto(o.nombre).includes(q) || o.prefijo.slice(1).startsWith(q));
  }, [busqueda, todas]);

  function alEscribir(e: ChangeEvent<HTMLInputElement>) {
    const crudo = e.currentTarget.value;
    const cursor = e.currentTarget.selectionStart ?? crudo.length;

    // Pegó el número con el prefijo adelante: se toma el país de ahí.
    const pegado = leerPegadoInternacional(crudo);
    if (pegado) { onChange(pegado); return; }

    // Borró un espacio o un guion: los dígitos no cambian y el formato lo
    // volvería a poner, así que el borrado no haría nada. Se borra el dígito
    // de antes.
    let digitos = crudo.replace(/\D/g, '');
    const antes = value.numero.replace(/\D/g, '');
    if (crudo.length < value.numero.length && digitos === antes) {
      const digitosAntesDelCursor = crudo.slice(0, cursor).replace(/\D/g, '').length;
      if (digitosAntesDelCursor > 0) {
        digitos = digitos.slice(0, digitosAntesDelCursor - 1) + digitos.slice(digitosAntesDelCursor);
      }
    }
    onChange({ pais: value.pais, numero: formatearMientrasEscribe(value.pais, digitos) });
  }

  return (
    <Input.Wrapper
      // La aclaración va a la derecha del rótulo y sólo para Argentina, donde
      // el 0 y el 15 se tipean por costumbre: la caja los limpia igual, pero
      // así ya se escribe el número como se guarda (2345 55-5533).
      label={value.pais === 'AR'
        ? <>{label}<Text span c="dimmed" size="sm" fw={400} ml={8}>con la característica, sin el 0 ni el 15</Text></>
        : label}
      error={error}
      size={size}
      required={required}
      labelProps={{ htmlFor: id }}
    >
      <Group gap="xs" wrap="nowrap" align="flex-start">
        <Combobox
          store={combobox}
          width={300}
          position="bottom-start"
          withinPortal
          onOptionSubmit={(pais) => {
            const nuevo = todas.find((o) => o.pais === pais)?.pais ?? value.pais;
            onChange({ pais: nuevo, numero: formatearMientrasEscribe(nuevo, value.numero) });
            combobox.closeDropdown();
          }}
        >
          <Combobox.Target targetType="button">
            <InputBase
              component="button"
              type="button"
              pointer
              size={size}
              w={124}
              style={{ flexShrink: 0 }}
              error={!!error}
              rightSection={<Combobox.Chevron />}
              rightSectionPointerEvents="none"
              onClick={() => combobox.toggleDropdown()}
              aria-label={`País del teléfono: ${actual?.nombre ?? value.pais} ${prefijoDe(value.pais)}. Tocá para cambiarlo.`}
            >
              <Group gap={8} wrap="nowrap" component="span">
                <Bandera pais={value.pais} />
                <Text span fw={600} size={size}>{prefijoDe(value.pais)}</Text>
              </Group>
            </InputBase>
          </Combobox.Target>

          <Combobox.Dropdown>
            <Combobox.Search
              value={busqueda}
              onChange={(e) => setBusqueda(e.currentTarget.value)}
              placeholder="Buscar país"
              aria-label="Buscar país"
            />
            <Combobox.Options mah={300} style={{ overflowY: 'auto' }}>
              {filtradas.length === 0
                ? <Combobox.Empty>No encontramos ese país</Combobox.Empty>
                : filtradas.map((o) => (
                  <Combobox.Option value={o.pais} key={o.pais} active={o.pais === value.pais} py="sm">
                    <Group justify="space-between" wrap="nowrap" gap="sm">
                      <Group gap="sm" wrap="nowrap">
                        <Bandera pais={o.pais} lazy />
                        <Text size="md" fw={o.pais === value.pais ? 700 : 400}>{o.nombre}</Text>
                      </Group>
                      <Text size="md" c="dimmed">{o.prefijo}</Text>
                    </Group>
                  </Combobox.Option>
                ))}
            </Combobox.Options>
          </Combobox.Dropdown>
        </Combobox>

        {/* Sin `label` propio a propósito: el rótulo visible es el del
            `Input.Wrapper`, atado a esta caja por `htmlFor={id}`. */}
        <TextInput
          id={id}
          style={{ flex: 1, minWidth: 0 }}
          size={size}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder={value.pais === 'AR' ? '2345 123456' : 'Número'}
          value={value.numero}
          error={!!error}
          onChange={alEscribir}
          onBlur={() => onChange(prolijar(value))}
        />
      </Group>
    </Input.Wrapper>
  );
}

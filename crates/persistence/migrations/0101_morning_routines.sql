-- Una rutina editable por cuenta; las plantillas nunca contienen datos de otra persona.
CREATE TABLE morning_routines (
    user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
    version integer NOT NULL DEFAULT 1
);
CREATE TABLE morning_routine_items (
    user_id uuid NOT NULL REFERENCES morning_routines(user_id) ON DELETE CASCADE,
    habit_id uuid NOT NULL,
    position integer NOT NULL,
    input_mode text NOT NULL CHECK (input_mode IN ('checkbox', 'value', 'counter')),
    increment numeric(10,3) CHECK (increment > 0),
    PRIMARY KEY (user_id, habit_id),
    UNIQUE (user_id, position),
    FOREIGN KEY (user_id, habit_id) REFERENCES habits(user_id, id) ON DELETE CASCADE,
    CHECK ((input_mode = 'counter') = (increment IS NOT NULL))
);

-- Los controles rápidos y el cliente trabajan en milésimas; no redondear al guardar.
ALTER TABLE habit_entries ALTER COLUMN quantity TYPE numeric(14,3);

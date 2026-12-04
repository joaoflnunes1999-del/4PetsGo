-- The animal's identification number stays private: pet_care.microchip (read only by the Owner and by the Pet
-- Sitter of a confirmed mission) already holds it and the contract reads it there. The public column added the same
-- day on pets (readable by every member) is removed; it was never filled.
alter table public.pets drop column if exists identification_number;

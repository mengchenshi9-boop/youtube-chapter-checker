-- Contact messages in the shape the owner's Studio inbox reads (owner-accounts.md).
ALTER TABLE shipsite_contact_messages ADD COLUMN path TEXT;
ALTER TABLE shipsite_contact_messages ADD COLUMN payload TEXT;

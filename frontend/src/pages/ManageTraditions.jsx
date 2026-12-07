import { useCallback, useEffect, useState } from 'react';
import api from '../api';
import DashboardShell from '../components/DashboardShell';
import './ManageTraditions.css';

function parseTagInput(value) {
  return [...new Set(
    String(value || '')
      .split(',')
      .map((tag) => tag.trim().toLowerCase().replace(/[\s_-]+/g, ''))
      .filter(Boolean),
  )];
}

function truncateDescription(text) {
  if (typeof text !== 'string') return '';
  if (text.length <= 150) return text;
  return `${text.slice(0, 150)}...`;
}

function ManageTraditions() {
  const [searchTerm, setSearchTerm] = useState('');
  const [traditions, setTraditions] = useState([]);

  const [selectedTradition, setSelectedTradition] = useState(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [availableTags, setAvailableTags] = useState([]);

  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    tagsText: '',
    imagePath: '',
  });
  const [newBannerFile, setNewBannerFile] = useState(null);

  const [addForm, setAddForm] = useState({
    title: '',
    description: '',
    selectedTags: [],
    imageFile: null,
  });

  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [togglingActive, setTogglingActive] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const loadTraditions = useCallback(async () => {
    try {
      const response = await api.get('/traditions/all');
      setTraditions(response.data);
    } catch (error) {
      console.error('Error loading traditions:', error);
      setTraditions([]);
      setMessage({ type: 'error', text: 'Failed to load traditions.' });
    }
  }, []);

  const query = searchTerm.trim().toLowerCase();
  const shownTraditions = traditions.filter((tradition) => `${tradition.title} ${tradition.description}`.toLowerCase().includes(query));

  const loadTagOptions = useCallback(async () => {
    const response = await api.get('/traditions/tags');

    const tags = Array.isArray(response.data?.tags) ? response.data.tags : [];
    setAvailableTags(tags);
    return tags;
  }, []);

  useEffect(() => {
    loadTraditions();
  }, [loadTraditions]);

  useEffect(() => {
    if (!message.text) return undefined;

    const timeoutId = window.setTimeout(() => {
      setMessage({ type: '', text: '' });
    }, 3500);

    return () => window.clearTimeout(timeoutId);
  }, [message.text]);

  const openEditModal = (tradition) => {
    setSelectedTradition(tradition);
    setEditForm({
      title: tradition.title || '',
      description: tradition.description || '',
      tagsText: Array.isArray(tradition.tags)
        ? tradition.tags.map((tag) => tag?.tag || tag).filter(Boolean).join(', ')
        : '',
      imagePath: tradition.image || '',
    });
    setNewBannerFile(null);
    setIsEditOpen(true);
  };

  const closeEditModal = () => {
    setIsEditOpen(false);
    setSelectedTradition(null);
    setNewBannerFile(null);
  };

  const openAddModal = async () => {
    setMessage({ type: '', text: '' });
    setAddForm({
      title: '',
      description: '',
      selectedTags: [],
      imageFile: null,
    });

    try {
      await loadTagOptions();
      setIsAddOpen(true);
    } catch (error) {
      console.error('Error loading available tags:', error);
      setMessage({ type: 'error', text: 'Unable to load tags. Please try again.' });
    }
  };

  const toggleAddTag = (tag) => {
    setAddForm((prev) => {
      const exists = prev.selectedTags.includes(tag);
      return {
        ...prev,
        selectedTags: exists
          ? prev.selectedTags.filter((item) => item !== tag)
          : [...prev.selectedTags, tag],
      };
    });
  };

  const uploadBanner = async (file) => {
    const formData = new FormData();
    formData.append('image', file);
    const response = await api.post('/traditions/upload-image', formData);
    return response.data.image;
  };

  const handleSaveChanges = async () => {
    if (!selectedTradition) return;

    const title = editForm.title.trim();
    const description = editForm.description.trim();
    const tags = parseTagInput(editForm.tagsText);

    if (!title || !description) {
      setMessage({ type: 'error', text: 'Name and description are required.' });
      return;
    }

    if (!editForm.imagePath && !newBannerFile) {
      setMessage({ type: 'error', text: 'Banner image is required.' });
      return;
    }

    setSaving(true);
    setMessage({ type: '', text: '' });

    try {
      let imagePath = editForm.imagePath;
      if (newBannerFile) {
        imagePath = await uploadBanner(newBannerFile);
      }

      await api.patch(`/traditions/${selectedTradition.tradition_id}`, {
        title,
        description,
        image: imagePath,
        tags,
      });

      await loadTraditions();
      closeEditModal();
      setMessage({ type: 'success', text: 'Tradition updated successfully.' });
    } catch (error) {
      console.error('Error updating tradition:', error);
      setMessage({
        type: 'error',
        text: error.response?.data?.error || 'Failed to update tradition.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!selectedTradition) return;

    const isActive = !selectedTradition.is_active;
    setTogglingActive(true);
    setMessage({ type: '', text: '' });

    try {
      await api.patch(`/traditions/${selectedTradition.tradition_id}`, { is_active: isActive });

      await loadTraditions();
      closeEditModal();
      setMessage({ type: 'success', text: isActive ? 'Restored.' : 'Retired.' });
    } catch (error) {
      console.error('Error changing tradition status:', error);
      setMessage({
        type: 'error',
        text: error.response?.data?.error || 'Failed to update tradition.',
      });
    } finally {
      setTogglingActive(false);
    }
  };

  const handleCreateTradition = async (event) => {
    event.preventDefault();

    const title = addForm.title.trim();
    const description = addForm.description.trim();
    const tags = addForm.selectedTags;

    if (!title || !description || !addForm.imageFile) {
      setMessage({ type: 'error', text: 'Name, description, tags, and banner image are required.' });
      return;
    }

    if (tags.length === 0) {
      setMessage({ type: 'error', text: 'Please provide at least one tag.' });
      return;
    }

    setCreating(true);
    setMessage({ type: '', text: '' });

    try {
      const uploadedImage = await uploadBanner(addForm.imageFile);

      await api.post('/traditions', {
        title,
        description,
        image: uploadedImage,
        tags,
      });

      setAddForm({
        title: '',
        description: '',
        selectedTags: [],
        imageFile: null,
      });
      setIsAddOpen(false);
      await loadTraditions();
      setMessage({ type: 'success', text: 'New tradition added.' });
    } catch (error) {
      console.error('Error creating tradition:', error);
      setMessage({
        type: 'error',
        text: error.response?.data?.error || 'Failed to create tradition.',
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <DashboardShell>
      <section className="manage-search-row">
        <div className="manage-search-input-container">
          <input
            type="text"
            placeholder="Search traditions..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </div>

        <button
          type="button"
          className="manage-add-btn"
          onClick={openAddModal}
        >
          Add New Tradition
        </button>
      </section>

      {message.text && (
        <div className={`manage-alert manage-alert--${message.type}`} role="status">
          {message.text}
        </div>
      )}

      <section className="manage-traditions-grid">
        {searchTerm && shownTraditions.length === 0 && (
          <p className="manage-empty">"{searchTerm}" not found.</p>
        )}

        {!searchTerm && traditions.length === 0 && (
          <p className="manage-empty">No traditions available yet.</p>
        )}

        {shownTraditions.map((tradition) => {
          const normalizedTags = Array.isArray(tradition.tags)
            ? tradition.tags.map((tag) => tag?.tag || tag).filter(Boolean)
            : [];
          const previewDescription = truncateDescription(tradition.description);

          return (
            <article key={tradition.tradition_id} className="manage-card">
              <div className="manage-card__media">
                <img
                  src={tradition.image}
                  alt={tradition.title || 'Tradition'}
                />
              </div>
              <div className="manage-card__body">
                <h3>{tradition.title}{!tradition.is_active && ' (retired)'}</h3>
                {previewDescription && <p>{previewDescription}</p>}
                {normalizedTags.length > 0 && (
                  <div className="manage-tags-row">
                    {normalizedTags.map((tag) => (
                      <span key={`${tradition.tradition_id}-${tag}`} className="manage-tag">{tag}</span>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  className="manage-edit-btn"
                  onClick={() => openEditModal(tradition)}
                >
                  Edit Tradition
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {isEditOpen && selectedTradition && (
        <div className="manage-modal-backdrop" onClick={closeEditModal}>
          <div className="manage-modal" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="manage-modal-close" onClick={closeEditModal}>x</button>

            <h2>Edit Tradition</h2>

            <label htmlFor="edit-title">Name</label>
            <input
              id="edit-title"
              type="text"
              value={editForm.title}
              onChange={(event) => setEditForm((prev) => ({ ...prev, title: event.target.value }))}
            />

            <label htmlFor="edit-description">Description</label>
            <textarea
              id="edit-description"
              rows={5}
              value={editForm.description}
              onChange={(event) => setEditForm((prev) => ({ ...prev, description: event.target.value }))}
            />

            <label htmlFor="edit-tags">Tags (comma-separated)</label>
            <input
              id="edit-tags"
              type="text"
              list="manage-tag-options"
              value={editForm.tagsText}
              onChange={(event) => setEditForm((prev) => ({ ...prev, tagsText: event.target.value }))}
              placeholder="sports, oncampus"
            />

            <label htmlFor="edit-image">Banner image</label>
            <input
              id="edit-image"
              type="file"
              accept="image/*"
              onChange={(event) => setNewBannerFile(event.target.files?.[0] || null)}
            />

            <div className="manage-modal-preview">
              <img
                src={newBannerFile ? URL.createObjectURL(newBannerFile) : editForm.imagePath}
                alt="Tradition banner preview"
              />
            </div>

            <div className="manage-modal-actions">
              <button
                type="button"
                className="manage-delete-btn"
                onClick={handleToggleActive}
                disabled={togglingActive}
              >
                {selectedTradition.is_active ? 'Retire' : 'Restore'}
              </button>
              <button type="button" className="manage-cancel-btn" onClick={closeEditModal}>Cancel</button>
              <button type="button" className="manage-save-btn" onClick={handleSaveChanges} disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {isAddOpen && (
        <div className="manage-modal-backdrop" onClick={() => setIsAddOpen(false)}>
          <div className="manage-modal" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="manage-modal-close" onClick={() => setIsAddOpen(false)}>x</button>

            <h2>Add New Tradition</h2>

            <form onSubmit={handleCreateTradition} className="manage-add-form">
              <label htmlFor="add-title">Name</label>
              <input
                id="add-title"
                type="text"
                value={addForm.title}
                onChange={(event) => setAddForm((prev) => ({ ...prev, title: event.target.value }))}
                required
              />

              <label htmlFor="add-description">Description</label>
              <textarea
                id="add-description"
                rows={5}
                value={addForm.description}
                onChange={(event) => setAddForm((prev) => ({ ...prev, description: event.target.value }))}
                required
              />

              <fieldset className="manage-tag-fieldset">
                <legend>Tags</legend>
                <div className="manage-tag-checkboxes">
                  {availableTags.map((tag) => (
                    <label key={tag} className="manage-tag-checkbox">
                      <input
                        type="checkbox"
                        checked={addForm.selectedTags.includes(tag)}
                        onChange={() => toggleAddTag(tag)}
                      />
                      <span>{tag}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <label htmlFor="add-image">Banner image</label>
              <input
                id="add-image"
                type="file"
                accept="image/*"
                onChange={(event) => setAddForm((prev) => ({ ...prev, imageFile: event.target.files?.[0] || null }))}
                required
              />

              <div className="manage-modal-actions">
                <button type="button" className="manage-cancel-btn" onClick={() => setIsAddOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="manage-save-btn" disabled={creating}>
                  {creating ? 'Adding...' : 'Add Tradition'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

export default ManageTraditions;

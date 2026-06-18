# System Design Diagrams

This folder contains the system analysis and design diagrams for the **Integrated Spice Operations System**.

## Files

### 1. `er_diagram.mmd`
**Entity-Relationship (ER) Diagram** in Mermaid format showing the database structure with all entities, attributes, and relationships.

### 2. `class_diagram.puml`
**Class Diagram** in PlantUML format showing the object-oriented design with classes, attributes, methods, and relationships.

### 3. `usecase_diagram.puml`
**Use Case Diagram** in PlantUML format showing actors, use cases, and system interactions.

---

## How to Render Diagrams

### Option 1: Online Rendering (Easiest)

#### For Mermaid (ER Diagram)
1. Visit https://mermaid.live/
2. Copy the contents of `er_diagram.mmd`
3. Paste into the editor
4. Click "Download PNG" or "Download SVG"

#### For PlantUML (Class & Use Case Diagrams)
1. Visit http://www.plantuml.com/plantuml/
2. Copy the contents of `class_diagram.puml` or `usecase_diagram.puml`
3. Paste into the editor
4. Click "Submit" to generate the diagram
5. Right-click the image and save

### Option 2: VS Code Extensions

Install these extensions in Visual Studio Code:

1. **Mermaid Preview** (bierner.markdown-mermaid)
   - Open `er_diagram.mmd`
   - Press `Ctrl+Shift+V` (Windows) or `Cmd+Shift+V` (Mac)
   - Right-click the preview → "Export diagram"

2. **PlantUML** (jebbs.plantuml)
   - Open `.puml` files
   - Press `Alt+D` to preview
   - Right-click → "Export Current Diagram"

### Option 3: Command Line

#### For Mermaid
```bash
# Install Mermaid CLI
npm install -g @mermaid-js/mermaid-cli

# Generate PNG
mmdc -i er_diagram.mmd -o er_diagram.png

# Generate SVG
mmdc -i er_diagram.mmd -o er_diagram.svg
```

#### For PlantUML
```bash
# Install PlantUML
npm install -g node-plantuml

# Generate PNG
puml generate class_diagram.puml -o class_diagram.png
puml generate usecase_diagram.puml -o usecase_diagram.png
```

### Option 4: Docker (No Installation Required)

#### For Mermaid
```bash
docker run --rm -v ${PWD}:/data minlag/mermaid-cli -i /data/er_diagram.mmd -o /data/er_diagram.png
```

#### For PlantUML
```bash
docker run --rm -v ${PWD}:/data plantuml/plantuml /data/class_diagram.puml
docker run --rm -v ${PWD}:/data plantuml/plantuml /data/usecase_diagram.puml
```

---

## Diagram Types Explained

### ER Diagram (Entity-Relationship)
- **Purpose**: Shows database structure
- **Shows**: Tables, columns, data types, primary keys, foreign keys, relationships
- **Used for**: Database design, understanding data flow

### Class Diagram
- **Purpose**: Shows object-oriented design
- **Shows**: Classes, attributes, methods, inheritance, associations
- **Used for**: Software architecture, code structure planning

### Use Case Diagram
- **Purpose**: Shows system functionality from user perspective
- **Shows**: Actors, use cases, system boundaries, relationships
- **Used for**: Requirements analysis, feature planning

---

## Quick Reference

### Cardinality Notation
- `||--o{` : One-to-many
- `||--||` : One-to-one
- `}o--o{` : Many-to-many

### UML Relationship Types
- `-->` : Association
- `--|>` : Inheritance
- `..|>` : Implementation
- `..>` : Dependency
- `<<includes>>` : Include relationship
- `<<extends>>` : Extend relationship

---

## Integration with Documentation

These diagrams are embedded in the main documentation file:
- `../SYSTEM_DESIGN_DIAGRAMS.md`

For presentation or reports, generate PNG/SVG images and insert them directly.

---

## Maintenance

When the database schema or system design changes:
1. Update the Django models
2. Run migrations
3. Update the diagram files in this folder
4. Regenerate images
5. Update the main documentation

---

**Project**: Integrated Spice Operations System  
**Group**: IIT 21  
**Date**: June 2026

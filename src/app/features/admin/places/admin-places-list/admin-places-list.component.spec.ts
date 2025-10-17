import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AdminPlacesListComponent } from './admin-places-list.component';

describe('AdminPlacesListComponent', () => {
  let component: AdminPlacesListComponent;
  let fixture: ComponentFixture<AdminPlacesListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminPlacesListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AdminPlacesListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
